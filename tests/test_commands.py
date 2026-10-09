"""Offline command regressions: Discord requests are intercepted by mocks."""

import io
import unittest
from contextlib import redirect_stdout
from types import SimpleNamespace as NS
from unittest.mock import AsyncMock, Mock

import discord

import attack_panel_cyber as app


REQUESTED_ID = 123456789012345678


def text_channel(channel_id, name, position=0):
    channel = Mock(spec=discord.TextChannel)
    channel.id = channel_id
    channel.name = name
    channel.position = position
    channel.category = None
    channel.type = discord.ChannelType.text
    channel.send = AsyncMock()
    channel.edit = AsyncMock()
    channel.delete = AsyncMock()

    async def history(**kwargs):
        for message in ():
            yield message

    channel.history = history
    return channel


def member(member_id, name, display_name=None):
    return NS(
        id=member_id, name=name, display_name=display_name or name,
        global_name=None, bot=False, add_roles=AsyncMock(), remove_roles=AsyncMock(),
        kick=AsyncMock(), timeout=AsyncMock(), edit=AsyncMock(),
    )


def role(role_id, name):
    return NS(id=role_id, name=name, members=[])


def category(category_id, name, channels=None):
    return NS(id=category_id, name=name, channels=channels or [])


class CommandRegressionTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.output = io.StringIO()
        output_context = redirect_stdout(self.output)
        output_context.__enter__()
        self.addCleanup(output_context.__exit__, None, None, None)
        self.http = NS(ban=AsyncMock())
        self.guild = NS(
            id=777777777777777777, name="Servidor", member_count=1,
            members=[], channels=[], categories=[], roles=[],
            create_text_channel=AsyncMock(), create_voice_channel=AsyncMock(),
            _state=NS(http=self.http),
        )
        self.guild.get_channel = lambda target: next(
            (c for c in self.guild.channels if c.id == target), None
        )
        self.guild.get_member = lambda target: next(
            (m for m in self.guild.members if m.id == target), None
        )
        self.guild.get_role = lambda target: next(
            (r for r in self.guild.roles if r.id == target), None
        )
        # Exercise discord.py's real translation to the HTTP deletion parameter.
        self.guild.ban = lambda user, **kwargs: discord.Guild.ban(self.guild, user, **kwargs)
        self.client = NS(guilds=[self.guild])
        self.cli = app.CLI(self.client)
        self.cli.guild = self.guild
        self.cli.confirm = AsyncMock(return_value=True)

    async def test_ban_member_preserves_all_messages_in_discord_request(self):
        target = member(REQUESTED_ID, "Fulano")
        self.guild.members = [target]
        await self.cli.cmd_ban('Fulano "motivo completo"')
        self.http.ban.assert_awaited_once_with(
            REQUESTED_ID, self.guild.id, 0, reason="motivo completo"
        )
        confirmation = self.cli.confirm.await_args.args[0]
        self.assertIn(str(REQUESTED_ID), confirmation)
        self.assertIn("preservando as mensagens", confirmation)

    async def test_ban_absent_id_never_targets_numeric_nickname(self):
        self.guild.members = [member(999, "other", f"user-{REQUESTED_ID}")]
        await self.cli.cmd_ban(str(REQUESTED_ID))
        self.http.ban.assert_awaited_once_with(
            REQUESTED_ID, self.guild.id, 0, reason=None
        )

    async def test_ban_cancellation_does_not_issue_request(self):
        self.cli.confirm.return_value = False
        await self.cli.cmd_ban(str(REQUESTED_ID))
        self.http.ban.assert_not_awaited()

    async def test_ban_ambiguous_name_does_not_confirm_or_issue_request(self):
        self.guild.members = [member(11, "user1", "Fulano"), member(22, "user2", "Fulano")]
        with self.assertRaisesRegex(ValueError, "Vários membros"):
            await self.cli.cmd_ban("Fulano")
        self.cli.confirm.assert_not_awaited()
        self.http.ban.assert_not_awaited()

    def test_missing_member_id_and_mentions_never_fall_back_to_names(self):
        self.guild.members = [member(999, "other", str(REQUESTED_ID))]
        for query in (str(REQUESTED_ID), f"<@{REQUESTED_ID}>", f"<@!{REQUESTED_ID}>"):
            with self.subTest(query=query), self.assertRaisesRegex(ValueError, "não encontrado"):
                self.cli.find_member(query)

    async def test_missing_member_id_prevents_moderation_side_effects(self):
        wrong = member(999, "other", f"user-{REQUESTED_ID}")
        self.guild.members = [wrong]
        for command, suffix in ((self.cli.cmd_kick, ""), (self.cli.cmd_timeout, " 10"),
                                (self.cli.cmd_apelido, " novo")):
            with self.subTest(command=command.__name__), self.assertRaises(ValueError):
                await command(f"{REQUESTED_ID}{suffix}")
        wrong.kick.assert_not_awaited()
        wrong.timeout.assert_not_awaited()
        wrong.edit.assert_not_awaited()
        self.cli.confirm.assert_not_awaited()

    def test_member_id_and_mentions_resolve_actual_member(self):
        target = member(REQUESTED_ID, "Fulano")
        self.guild.members = [member(999, str(REQUESTED_ID)), target]
        for query in (str(REQUESTED_ID), f"<@{REQUESTED_ID}>", f"<@!{REQUESTED_ID}>"):
            with self.subTest(query=query):
                self.assertIs(self.cli.find_member(query), target)

    def test_member_names_global_names_and_partial_names_still_resolve(self):
        target = member(11, "user", "Apelido")
        target.global_name = "Global"
        self.guild.members = [target]
        for query in ("@UsEr", "apelido", "GLOBAL", "pelid"):
            with self.subTest(query=query):
                self.assertIs(self.cli.find_member(query), target)

    def test_member_ambiguity_reports_ids(self):
        self.guild.members = [member(111, "a", "Same"), member(222, "b", "Same")]
        with self.assertRaises(ValueError) as raised:
            self.cli.find_member("same")
        self.assertIn("111", str(raised.exception))
        self.assertIn("222", str(raised.exception))

    async def test_missing_channel_id_prevents_send_rename_and_delete(self):
        wrong = text_channel(999, f"backup-{REQUESTED_ID}")
        self.guild.channels = [wrong]
        for command, suffix in ((self.cli.cmd_msgem, " mensagem privada"),
                                (self.cli.cmd_renomear, " novo-nome"),
                                (self.cli.cmd_excluir_canal, "")):
            with self.subTest(command=command.__name__), self.assertRaises(ValueError):
                await command(f"{REQUESTED_ID}{suffix}")
        wrong.send.assert_not_awaited()
        wrong.edit.assert_not_awaited()
        wrong.delete.assert_not_awaited()
        self.cli.confirm.assert_not_awaited()

    def test_missing_channel_mention_does_not_match_name(self):
        self.guild.channels = [text_channel(999, f"backup-<#{REQUESTED_ID}>")]
        with self.assertRaisesRegex(ValueError, "não encontrado"):
            self.cli.find_channel(f"<#{REQUESTED_ID}>")

    def test_channel_id_takes_precedence_over_numeric_name(self):
        target = text_channel(REQUESTED_ID, "correto")
        self.guild.channels = [text_channel(999, str(REQUESTED_ID)), target]
        for query in (str(REQUESTED_ID), f"<#{REQUESTED_ID}>"):
            with self.subTest(query=query):
                self.assertIs(self.cli.find_channel(query), target)

    def test_channel_name_and_partial_name_still_resolve(self):
        target = text_channel(123, "geral-equipe")
        self.guild.channels = [target]
        for query in ("#GERAL-EQUIPE", "equipe"):
            with self.subTest(query=query):
                self.assertIs(self.cli.find_channel(query), target)

    def test_duplicate_channel_names_report_ids(self):
        self.guild.channels = [text_channel(111, "geral"), text_channel(222, "geral")]
        with self.assertRaises(ValueError) as raised:
            self.cli.find_channel("geral")
        self.assertIn("111", str(raised.exception))
        self.assertIn("222", str(raised.exception))

    def test_category_id_takes_precedence_over_numeric_name(self):
        target = category(REQUESTED_ID, "correta")
        self.guild.categories = [category(999, str(REQUESTED_ID)), target]
        self.assertIs(self.cli.find_category(str(REQUESTED_ID)), target)

    def test_missing_category_id_does_not_match_numeric_name(self):
        self.guild.categories = [category(999, str(REQUESTED_ID))]
        with self.assertRaisesRegex(ValueError, "não encontrada"):
            self.cli.find_category(str(REQUESTED_ID))

    async def test_ambiguous_category_prevents_creating_channel_and_reports_ids(self):
        self.guild.categories = [category(111, "Equipe"), category(222, "equipe")]
        for command in (self.cli.cmd_criar_texto, self.cli.cmd_criar_voz):
            with self.subTest(command=command.__name__), self.assertRaises(ValueError) as raised:
                await command("privado Equipe")
            self.assertIn("111", str(raised.exception))
            self.assertIn("222", str(raised.exception))
        self.guild.create_text_channel.assert_not_awaited()
        self.guild.create_voice_channel.assert_not_awaited()

    async def test_category_id_disambiguates_channel_creation(self):
        target = category(222, "Equipe")
        self.guild.categories = [category(111, "Equipe"), target]
        await self.cli.cmd_criar_texto("privado 222")
        self.guild.create_text_channel.assert_awaited_once_with("privado", category=target)

    async def test_missing_role_id_prevents_grant_and_removal(self):
        target = member(555, "Fulano")
        self.guild.members = [target]
        self.guild.roles = [role(999, str(REQUESTED_ID))]
        for command in (self.cli.cmd_cargo_dar, self.cli.cmd_cargo_tirar):
            with self.subTest(command=command.__name__), self.assertRaises(ValueError):
                await command(f"Fulano {REQUESTED_ID}")
        target.add_roles.assert_not_awaited()
        target.remove_roles.assert_not_awaited()

    async def test_ambiguous_role_prevents_grant_and_removal_and_reports_ids(self):
        target = member(555, "Fulano")
        self.guild.members = [target]
        self.guild.roles = [role(111, "VIP"), role(222, "vip")]
        for command in (self.cli.cmd_cargo_dar, self.cli.cmd_cargo_tirar):
            with self.subTest(command=command.__name__), self.assertRaises(ValueError) as raised:
                await command("Fulano VIP")
            self.assertIn("111", str(raised.exception))
            self.assertIn("222", str(raised.exception))
        target.add_roles.assert_not_awaited()
        target.remove_roles.assert_not_awaited()

    async def test_role_id_disambiguates_grant(self):
        target = member(555, "Fulano")
        desired_role = role(222, "VIP")
        self.guild.members = [target]
        self.guild.roles = [role(111, "VIP"), desired_role]
        await self.cli.cmd_cargo_dar("Fulano 222")
        target.add_roles.assert_awaited_once_with(desired_role)

    def test_role_id_and_mention_take_precedence_over_numeric_name(self):
        target = role(REQUESTED_ID, "Correto")
        self.guild.roles = [role(999, str(REQUESTED_ID)), target]
        for query in (str(REQUESTED_ID), f"<@&{REQUESTED_ID}>"):
            with self.subTest(query=query):
                self.assertIs(self.cli.find_role(query), target)

    async def test_guild_id_takes_precedence_over_numeric_name(self):
        target = NS(id=REQUESTED_ID, name="Correto")
        self.client.guilds = [NS(id=999, name=str(REQUESTED_ID)), target]
        self.cli.select_guild = Mock()
        await self.cli.cmd_servidor(str(REQUESTED_ID))
        self.cli.select_guild.assert_called_once_with(target)

    async def test_missing_guild_id_does_not_match_numeric_name(self):
        self.client.guilds = [NS(id=999, name=str(REQUESTED_ID))]
        self.cli.select_guild = Mock()
        with self.assertRaisesRegex(ValueError, "não encontrado"):
            await self.cli.cmd_servidor(str(REQUESTED_ID))
        self.cli.select_guild.assert_not_called()

    async def test_duplicate_guild_names_or_partial_names_report_ids(self):
        self.cli.select_guild = Mock()
        for names, query in ((("Equipe", "equipe"), "Equipe"),
                             (("Equipe A", "Equipe B"), "Equipe")):
            self.client.guilds = [NS(id=111, name=names[0]), NS(id=222, name=names[1])]
            with self.subTest(names=names), self.assertRaises(ValueError) as raised:
                await self.cli.cmd_servidor(query)
            self.assertIn("111", str(raised.exception))
            self.assertIn("222", str(raised.exception))
        self.cli.select_guild.assert_not_called()

    async def test_guild_exact_name_has_precedence_over_partial_matches(self):
        target = NS(id=222, name="Equipe")
        self.client.guilds = [NS(id=111, name="Equipe A"), target]
        self.cli.select_guild = Mock()
        await self.cli.cmd_servidor("equipe")
        self.cli.select_guild.assert_called_once_with(target)

    async def test_guild_menu_indices_still_work(self):
        target = NS(id=222, name="Outro")
        self.client.guilds.append(target)
        self.cli.select_guild = Mock()
        await self.cli.cmd_servidor("2")
        self.cli.select_guild.assert_called_once_with(target)

    async def test_guild_id_precedes_menu_index_when_both_exist(self):
        target = NS(id=1, name="Segundo")
        self.client.guilds.append(target)
        self.cli.select_guild = Mock()
        await self.cli.cmd_servidor("1")
        self.cli.select_guild.assert_called_once_with(target)

    async def test_channel_menu_indices_follow_display_order(self):
        first = text_channel(111, "primeiro", 0)
        second = text_channel(222, "segundo", 1)
        self.guild.channels = [second, first]
        await self.cli.cmd_usar("2")
        self.assertIs(self.cli.channel, second)

    async def test_channel_id_precedes_menu_index_when_both_exist(self):
        target = text_channel(1, "segundo", 1)
        self.guild.channels = [text_channel(111, "primeiro", 0), target]
        await self.cli.cmd_usar("1")
        self.assertIs(self.cli.channel, target)

    async def test_invalid_channel_index_never_matches_numeric_name(self):
        self.guild.channels = [text_channel(111, "3")]
        with self.assertRaises(ValueError):
            await self.cli.cmd_usar("3")
        self.assertIsNone(self.cli.channel)

    async def test_msgem_quoted_channel_preserves_literal_message(self):
        target = text_channel(123, "Sala Geral")
        self.guild.channels = [target]
        message = 'Olá  "mundo"! It\'s fine \\ **texto** <@123> #tag\nsegunda linha  '
        for query in ('"Sala Geral"', "'Sala Geral'", r"Sala\ Geral"):
            with self.subTest(query=query):
                target.send.reset_mock()
                await self.cli.cmd_msgem(f"{query} {message}")
                target.send.assert_awaited_once_with(message)
        self.assertIsNone(self.cli.channel)

    async def test_msgem_unquoted_channel_preserves_unmatched_message_quotes(self):
        target = text_channel(123, "geral")
        self.guild.channels = [target]
        message = 'mensagem com "aspas não fechadas e \\ barras'
        await self.cli.cmd_msgem(f"#geral {message}")
        target.send.assert_awaited_once_with(message)

    async def test_msgem_invalid_arguments_do_not_send(self):
        target = text_channel(123, "geral")
        self.guild.channels = [target]
        for args in ("", "geral", '"geral"   ', '"geral mensagem', '"" mensagem'):
            with self.subTest(args=args), self.assertRaises(ValueError):
                await self.cli.cmd_msgem(args)
        target.send.assert_not_awaited()

    async def test_lists_expose_ids_for_disambiguation(self):
        target = text_channel(123, "geral")
        self.guild.channels = [target]
        self.guild.categories = [category(234, "Equipe")]
        self.guild.roles = [role(345, "VIP")]
        self.guild.members = [member(456, "Fulano")]
        channels = self.cli.render_channels()
        self.assertIn("id: 123", channels)
        self.assertIn("id: 234", channels)
        await self.cli.cmd_cargos("")
        await self.cli.cmd_membros("")
        await self.cli.cmd_servidores("")
        listing = self.output.getvalue()
        for identifier in (345, 456, self.guild.id):
            self.assertIn(f"id: {identifier}", listing)


if __name__ == "__main__":
    unittest.main()
