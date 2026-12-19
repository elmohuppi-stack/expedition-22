#!/usr/bin/env node
/**
 * Vertont alle Dialogzeilen mit Gemini-TTS (Google Cloud) und legt sie als MP3 unter
 * public/audio/dialog/<schlüssel>.mp3 ab. Das Spiel spielt diese Dateien ab, zur Laufzeit gibt es
 * keine Schlüssel und keine Kosten.
 *
 * Voraussetzungen (einmalig auf dem Rechner, auf dem du vertonst):
 *   - gcloud CLI, angemeldet mit:  gcloud auth application-default login
 *   - Projekt mit Abrechnung und aktivierter Vertex-AI-API (aiplatform.googleapis.com)
 *   - ffmpeg (brew install ffmpeg)
 *
 * Aufruf:  npm run vertonen            nur fehlende oder geänderte Zeilen
 *          npm run vertonen -- --all   alle Zeilen neu erzeugen
 *
 * Stimme und Stil stehen unten in VOICES. Ändert sich eine Zeile oder ihr Sprecher, entsteht
 * eine neue Datei; die alte wird beim Lauf entfernt.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dialogKey } from '../src/data/dialogKey.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const OUT = join(ROOT, 'public', 'audio', 'dialog');
const PROJECT = process.env.GCP_PROJECT || 'expedition-22';
const MODEL = 'gemini-3.1-flash-tts-preview';
const ALL = process.argv.includes('--all');

/** Stimme und Stil pro Sprecher. Gemini-Stimmen: Puck, Aoede, Fenrir, Kore, Leda, Orus, Charon, Algenib, Zephyr, Callirrhoe … */
const VOICES = {
  'Konrad':    { voice: 'Algenib',    style: 'Read aloud in a calm, confident, heroic tone.' },
  'Hilde':     { voice: 'Aoede',      style: 'Read aloud in a warm, slightly worried tone.' },
  'Mira':      { voice: 'Kore',       style: 'Read aloud in a playful, confident, slightly sassy tone.' },
  'Wren':      { voice: 'Leda',       style: 'Read aloud in a brisk, lively, determined tone.' },
  'Pia':       { voice: 'Zephyr',     style: 'Read aloud in a cheerful, chatty market-stall tone.' },
  'Bernd':     { voice: 'Orus',       style: 'Read aloud in a gruff, down-to-earth tone.' },
  'Opa Fritz': { voice: 'Puck',       style: 'Read aloud in a warm, welcoming, grandfatherly tone.' },
  'Moosbart':  { voice: 'Fenrir',     style: 'Read aloud in a grumpy, low voice, slowly, with a sad undertone.' },
  'System':    { voice: 'Callirrhoe', style: 'Read aloud in a calm, neutral narrator tone.' },
};

/** Alle Dialogzeilen aus den Quelldateien: ['Sprecher', 'Text'] mit bekanntem Sprecher. */
function collectLines() {
  const speakers = Object.keys(VOICES).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const pat = new RegExp(`\\[\\s*'(${speakers})'\\s*,\\s*'((?:[^'\\\\]|\\\\.)*)'\\s*\\]`, 'g');
  const lines = new Map();
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.js')) {
        for (const m of readFileSync(p, 'utf8').matchAll(pat)) {
          const [, speaker, text] = m;
          if (text.includes('\\')) throw new Error(`Zeile mit Escape-Zeichen, bitte vereinfachen: ${text}`);
          lines.set(dialogKey(speaker, text), { speaker, text, file: relative(ROOT, p) });
        }
      }
    }
  };
  walk(SRC);
  return lines;
}

function accessToken() {
  return execFileSync('gcloud', ['auth', 'application-default', 'print-access-token'], { encoding: 'utf8' }).trim();
}

async function synthesize(token, speaker, text) {
  const { voice, style } = VOICES[speaker];
  const body = {
    contents: { role: 'user', parts: { text: `${style}\n${text}` } },
    generation_config: {
      speech_config: { language_code: 'de-DE', voice_config: { prebuilt_voice_config: { voice_name: voice } } },
    },
  };
  const url = `https://aiplatform.googleapis.com/v1beta1/projects/${PROJECT}/locations/global/publishers/google/models/${MODEL}:generateContent`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'x-goog-user-project': PROJECT, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.error) {
      if ([429, 500, 503].includes(data.error.code) && attempt < 3) {
        await new Promise((r) => setTimeout(r, 3000 * attempt));
        continue;
      }
      throw new Error(`${data.error.code} ${data.error.message?.slice(0, 200)}`);
    }
    const inline = data.candidates[0].content.parts[0].inlineData;
    return Buffer.from(inline.data, 'base64'); // PCM, 24 kHz, 16 Bit, mono
  }
}

function toMp3(pcm, outFile) {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0',
    '-codec:a', 'libmp3lame', '-q:a', '3', outFile], { input: pcm });
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const lines = collectLines();
  console.log(`${lines.size} Dialogzeilen gefunden.`);
  const token = accessToken();
  let made = 0, skipped = 0;
  const failed = [];

  for (const [key, { speaker, text }] of lines) {
    const outFile = join(OUT, `${key}.mp3`);
    if (existsSync(outFile) && !ALL) { skipped++; continue; }
    try {
      const pcm = await synthesize(token, speaker, text);
      toMp3(pcm, outFile);
      made++;
      console.log(`  ✓ ${speaker}: ${text.slice(0, 60)}${text.length > 60 ? '…' : ''}`);
    } catch (err) {
      failed.push({ speaker, text, err: err.message });
      console.log(`  ✗ ${speaker}: ${err.message}`);
    }
  }

  // Veraltete Dateien entfernen (Zeile geändert oder gelöscht)
  let pruned = 0;
  for (const f of readdirSync(OUT)) {
    if (f.endsWith('.mp3') && !lines.has(f.replace(/\.mp3$/, ''))) {
      unlinkSync(join(OUT, f));
      pruned++;
    }
  }

  console.log(`Fertig: ${made} neu, ${skipped} unverändert, ${pruned} entfernt, ${failed.length} fehlgeschlagen.`);
  if (failed.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
