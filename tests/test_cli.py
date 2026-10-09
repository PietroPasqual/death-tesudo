"""Offline command contract checks; all Discord mutations are AsyncMocks."""
import contextlib
from datetime import datetime, timezone
import io
import sys
from types import SimpleNamespace as NS
import unittest
from unittest.mock import AsyncMock, Mock, patch

sys.dont_write_bytecode = True
import attack_panel_cyber as app


CASES = {
    'ajuda': '', 'servidores': '', 'servidor': '1', 'info': '',
    'esquecer_token': '', 'canais': '', 'voltar': '', 'usar': '1',
    'msgem': 'geral texto com  dois espaços', 'responder': '500 resposta',
    'historico': '3', 'apagar_msg': '500', 'limpar': '2',
    'criar_texto': 'novo Categoria', 'criar_voz': 'voz Categoria',
    'criar_categoria': 'Nova Categoria', 'excluir_canal': 'geral',
    'renomear': 'geral novo-nome', 'topico': 'Novo tópico', 'slowmode': '30',
    'membros': 'alice', 'cargos': '', 'kick': 'alice motivo',
    'ban': 'alice motivo', 'unban': '300 motivo', 'timeout': 'alice 5 motivo',
    'apelido': 'alice Novo Nome', 'cargo_dar': 'alice VIP', 'cargo_tirar': 'alice VIP',
}


class CommandChecks(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.channel = Mock(spec=app.discord.TextChannel)
        self.channel.name = 'geral'
        self.channel.id, self.channel.position = 200, 0
        self.channel.type = app.discord.ChannelType.text
        self.channel.category = None
        self.member = NS(id=300, name='alice', display_name='Alice', global_name=None, bot=False,
                         kick=AsyncMock(), timeout=AsyncMock(), edit=AsyncMock(),
                         add_roles=AsyncMock(), remove_roles=AsyncMock())
        self.role = NS(id=400, name='VIP', members=[self.member])
        self.category = NS(id=201, name='Categoria', channels=[])
        self.message = NS(id=500, created_at=datetime.now(timezone.utc), clean_content='texto',
                          attachments=[], embeds=[], author=self.member, reply=AsyncMock(), delete=AsyncMock())
        self.history_limits = []

        async def history(*, limit):
            self.history_limits.append(limit)
            yield self.message

        self.channel.history = history
        self.channel.send = AsyncMock()
        self.channel.fetch_message = AsyncMock(return_value=self.message)
        self.channel.purge = AsyncMock(return_value=[self.message])
        self.channel.edit, self.channel.delete = AsyncMock(), AsyncMock()
        self.guild = NS(id=100, name='Servidor', member_count=1, owner='Owner',
                        channels=[self.channel], categories=[self.category],
                        text_channels=[self.channel], voice_channels=[], roles=[self.role],
                        members=[self.member], created_at=datetime.now(timezone.utc),
                        me=NS(guild_permissions=NS(administrator=False)),
                        get_channel=lambda value: self.channel if value == 200 else None,
                        get_member=lambda value: self.member if value == 300 else None,
                        get_role=lambda value: self.role if value == 400 else None,
                        create_text_channel=AsyncMock(), create_voice_channel=AsyncMock(),
                        create_category=AsyncMock(), ban=AsyncMock(), unban=AsyncMock())
        self.cli = app.CLI(NS(guilds=[self.guild]))
        self.cli.guild, self.cli.channel = self.guild, self.channel
        self.cli.confirm = AsyncMock(return_value=True)

    async def exercise(self, name):
        output = io.StringIO()
        with contextlib.redirect_stdout(output), patch.object(app, 'forget_token', return_value=True) as forget:
            await getattr(self.cli, 'cmd_' + name)(CASES[name])
        content = output.getvalue()
        if name == 'ajuda': self.assertIn('/ban', content)
        elif name in ('servidores', 'info'): self.assertIn('Servidor', content)
        elif name == 'servidor': self.assertIs(self.cli.guild, self.guild); self.assertIsNone(self.cli.channel)
        elif name == 'esquecer_token': forget.assert_called_once(); self.assertIn('removido', content)
        elif name == 'canais': self.assertIn('geral', content)
        elif name == 'voltar': self.assertIsNone(self.cli.channel)
        elif name == 'usar': self.assertIs(self.cli.channel, self.channel); self.assertEqual(self.history_limits, [15])
        elif name == 'msgem': self.channel.send.assert_awaited_once_with('texto com  dois espaços')
        elif name == 'responder': self.channel.fetch_message.assert_awaited_once_with(500); self.message.reply.assert_awaited_once_with('resposta')
        elif name == 'historico': self.assertEqual(self.history_limits, [3]); self.assertIn('texto', content)
        elif name == 'apagar_msg': self.channel.fetch_message.assert_awaited_once_with(500); self.message.delete.assert_awaited_once_with()
        elif name == 'limpar': self.channel.purge.assert_awaited_once_with(limit=2)
        elif name == 'criar_texto': self.guild.create_text_channel.assert_awaited_once_with('novo', category=self.category)
        elif name == 'criar_voz': self.guild.create_voice_channel.assert_awaited_once_with('voz', category=self.category)
        elif name == 'criar_categoria': self.guild.create_category.assert_awaited_once_with('Nova Categoria')
        elif name == 'excluir_canal': self.channel.delete.assert_awaited_once_with()
        elif name == 'renomear': self.channel.edit.assert_awaited_once_with(name='novo-nome')
        elif name == 'topico': self.channel.edit.assert_awaited_once_with(topic='Novo tópico')
        elif name == 'slowmode': self.channel.edit.assert_awaited_once_with(slowmode_delay=30)
        elif name == 'membros': self.assertIn('Alice', content)
        elif name == 'cargos': self.assertIn('VIP', content)
        elif name == 'kick': self.member.kick.assert_awaited_once_with(reason='motivo')
        elif name == 'ban': self.assertIs(self.guild.ban.await_args.args[0], self.member); self.assertEqual(self.guild.ban.await_args.kwargs['reason'], 'motivo')
        elif name == 'unban': self.assertEqual(self.guild.unban.await_args.args[0].id, 300)
        elif name == 'timeout': self.assertEqual(self.member.timeout.await_args.args[0].total_seconds(), 300)
        elif name == 'apelido': self.member.edit.assert_awaited_once_with(nick='Novo Nome')
        elif name == 'cargo_dar': self.member.add_roles.assert_awaited_once_with(self.role)
        elif name == 'cargo_tirar': self.member.remove_roles.assert_awaited_once_with(self.role)

    async def test_all_public_handlers_covered(self):
        self.assertEqual(set(CASES), {name[4:] for name in dir(app.CLI) if name.startswith('cmd_')})

    async def test_invalid_arguments_stop_before_mutations(self):
        for command in ('usar', 'msgem', 'responder', 'apagar_msg', 'limpar', 'criar_texto',
                        'criar_voz', 'criar_categoria', 'excluir_canal', 'renomear', 'slowmode',
                        'kick', 'ban', 'unban', 'timeout', 'apelido', 'cargo_dar', 'cargo_tirar'):
            with self.subTest(command=command), self.assertRaises(ValueError):
                await getattr(self.cli, 'cmd_' + command)('')
        for obj, fields in ((self.guild, ('ban', 'unban', 'create_category', 'create_text_channel', 'create_voice_channel')),
                            (self.channel, ('send', 'delete', 'edit', 'purge', 'fetch_message')),
                            (self.member, ('kick', 'timeout', 'edit', 'add_roles', 'remove_roles'))):
            for field in fields: getattr(obj, field).assert_not_awaited()

    async def test_negative_confirmation_prevents_destructive_calls(self):
        self.cli.confirm.return_value = False
        with contextlib.redirect_stdout(io.StringIO()):
            for command in ('limpar', 'excluir_canal', 'kick', 'ban'):
                await getattr(self.cli, 'cmd_' + command)(CASES[command])
        self.channel.purge.assert_not_awaited()
        self.channel.delete.assert_not_awaited()
        self.member.kick.assert_not_awaited()
        self.guild.ban.assert_not_awaited()

    async def test_cli_dispatches_commands_and_unknown_command_recovers(self):
        self.cli.cmd_info = AsyncMock()
        with contextlib.redirect_stdout(io.StringIO()) as output, \
             patch.object(app, 'show_banner', new=AsyncMock()), \
             patch.object(app, 'ainput', new=AsyncMock(side_effect=['/nao-existe', '/INFO', '/exit'])):
            await self.cli.run()
        self.cli.cmd_info.assert_awaited_once_with('')
        self.assertIn('Comando desconhecido', output.getvalue())


for command in CASES:
    def make_test(name):
        async def test(self):
            await self.exercise(name)
        return test
    setattr(CommandChecks, 'test_command_' + command, make_test(command))

if __name__ == '__main__':
    unittest.main(verbosity=2)
