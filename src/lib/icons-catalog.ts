import {
  siAnthropic, siAsana, siClaude, siCloudflare, siDiscord, siDocker, siDropbox, siFacebook, siFigma, siGithub, siGitlab,
  siGmail, siGoogle, siGooglecalendar, siGoogledocs, siGoogledrive, siGooglegemini, siGooglemeet, siGooglesheets,
  siGoogletranslate, siGrafana, siHuggingface, siInstagram, siJira, siKaggle, siLinear, siMdnwebdocs, siNetflix,
  siNetlify, siNotion, siNpm, siPostman, siProtonmail, siRailway, siReddit, siRender, siSentry, siSpotify,
  siStackoverflow, siSteam, siSupabase, siTelegram, siTrello, siTwitch, siVercel, siWhatsapp, siWikipedia, siX,
  siYoutube, siZoom,
} from 'simple-icons';
import { hostOf } from './url-guard';

export interface BrandIcon { title: string; path: string; hex: string }

/** [domínio, ícone, apelidos de busca]. Domínios mais específicos primeiro. */
export const CATALOG: [string, BrandIcon, string?][] = [
  ['mail.google.com', siGmail, 'email'], ['drive.google.com', siGoogledrive], ['calendar.google.com', siGooglecalendar, 'agenda'],
  ['docs.google.com/spreadsheets', siGooglesheets], ['docs.google.com', siGoogledocs], ['meet.google.com', siGooglemeet],
  ['translate.google.com', siGoogletranslate], ['gemini.google.com', siGooglegemini], ['google.com', siGoogle, 'g'],
  ['github.com', siGithub, 'gh'], ['gitlab.com', siGitlab, 'gl'], ['youtube.com', siYoutube, 'yt'], ['youtu.be', siYoutube, 'yt'],
  ['notion.so', siNotion], ['figma.com', siFigma], ['vercel.com', siVercel], ['netlify.com', siNetlify], ['cloudflare.com', siCloudflare, 'cf'],
  ['supabase.com', siSupabase], ['npmjs.com', siNpm], ['developer.mozilla.org', siMdnwebdocs, 'mdn'], ['stackoverflow.com', siStackoverflow, 'so'],
  ['reddit.com', siReddit], ['x.com', siX, 'twitter'], ['twitter.com', siX, 'twitter'], ['discord.com', siDiscord], ['web.whatsapp.com', siWhatsapp, 'wpp zap'],
  ['whatsapp.com', siWhatsapp, 'wpp zap'], ['telegram.org', siTelegram], ['spotify.com', siSpotify], ['trello.com', siTrello],
  ['atlassian.net', siJira, 'jira'], ['linear.app', siLinear], ['docker.com', siDocker], ['claude.ai', siClaude], ['anthropic.com', siAnthropic],
  ['twitch.tv', siTwitch], ['netflix.com', siNetflix], ['wikipedia.org', siWikipedia], ['instagram.com', siInstagram, 'ig'],
  ['facebook.com', siFacebook, 'fb'], ['huggingface.co', siHuggingface, 'hf'], ['render.com', siRender], ['railway.app', siRailway],
  ['postman.com', siPostman], ['sentry.io', siSentry], ['grafana.com', siGrafana], ['asana.com', siAsana], ['zoom.us', siZoom],
  ['dropbox.com', siDropbox], ['kaggle.com', siKaggle], ['steampowered.com', siSteam], ['proton.me', siProtonmail],
];

function entryFor(url: string) {
  const host = hostOf(url);
  let path = '';
  try {
    path = new URL(url).pathname;
  } catch {
    return undefined;
  }
  return CATALOG.find(([domain]) => {
    const [d, sub] = domain.split('/');
    return (host === d || host.endsWith(`.${d}`)) && (!sub || path.startsWith(`/${sub}`));
  });
}

export const brandFor = (url: string): BrandIcon | undefined => entryFor(url)?.[1];
export const aliasesFor = (url: string): string => entryFor(url)?.[2] ?? '';

export function monogram(title: string, url: string): { text: string; color: string } {
  const words = title.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const text = (words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? '?').slice(0, 2)).toUpperCase();
  let hash = 0;
  for (const c of hostOf(url) || title) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return { text, color: `hsl(${hash % 360} 34% 35%)` };
}
