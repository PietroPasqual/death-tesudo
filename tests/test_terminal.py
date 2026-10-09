"""Regression coverage for untrusted Discord text reaching the terminal."""
import contextlib
import io
from types import SimpleNamespace as NS
import unittest

import discord
import attack_panel_cyber as app


BLOCKED = set(range(32)) | set(range(127, 160)) | set(range(0x202A, 0x202F)) | set(range(0x2066, 0x206A))
PAYLOAD = 'Olá 👩\u200d💻\nlinha\tfinal\x1b[2J\x1b]52;c;RkFLRQ==\x07\x9b31m\u202e\u2066'


class TerminalChecks(unittest.IsolatedAsyncioTestCase):
    def assert_clean(self, value, multiline=True):
        text = app.ANSI_RE.sub('', value).replace(app.CLEAR_LINE, '')
        self.assertFalse([c for c in text if ord(c) in BLOCKED and not (multiline and c == '\n')])

    async def test_all_terminal_controls_are_removed(self):
        for code in sorted(BLOCKED):
            with self.subTest(code=hex(code)):
                value = 'a' + chr(code) + 'b'
                self.assert_clean(app.safe(value), multiline=False)
                self.assert_clean(app.safe(value, multiline=True))
        self.assertEqual(app.safe('Olá 👩\u200d💻\nlinha\tfinal', multiline=True), 'Olá 👩\u200d💻\nlinha final')

    async def test_message_author_and_attachment_sanitized(self):
        ref = {'cli': None}
        client = app.BotClient(lambda: ref['cli'], intents=discord.Intents.none())
        async with client:
            channel = NS(id=1, guild=None, name=PAYLOAD)
            message = discord.Message(state=client._connection, channel=channel, data={
                'id': '1450000000000000000', 'type': 0, 'content': PAYLOAD,
                'author': {'id': '2', 'username': PAYLOAD, 'global_name': PAYLOAD, 'discriminator': '0', 'avatar': None},
                'mentions': [], 'mention_roles': [],
                'attachments': [{'id': '3', 'filename': 'test.txt', 'size': 0,
                                 'url': 'https://example.invalid/' + PAYLOAD,
                                 'proxy_url': 'https://example.invalid/test'}],
            })
            self.assertIn('\x1b', message.clean_content)
            cli = app.CLI(client)
            ref['cli'] = cli
            cli.channel = channel
            with contextlib.redirect_stdout(io.StringIO()) as capture:
                await client.on_message(message)
                await client.on_message_edit(NS(content='antes'), message)
            self.assert_clean(capture.getvalue())
            self.assertIn('Olá 👩\u200d💻', capture.getvalue())

    async def test_external_names_in_prompt_and_channel_list(self):
        channel = NS(id=2, name=PAYLOAD, category=None, position=0, type=discord.ChannelType.text)
        guild = NS(id=1, name=PAYLOAD, channels=[channel], categories=[])
        cli = app.CLI(NS(guilds=[guild]))
        cli.guild, cli.channel = guild, channel
        self.assert_clean(cli.prompt(), multiline=False)
        self.assert_clean(cli.render_channels())


if __name__ == '__main__':
    unittest.main()
