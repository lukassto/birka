import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { TestInfo } from '@playwright/test';
import type { RawPhrase } from './voiceover-recorder';

// What a red VoiceOver test needs to be explained: was VoiceOver running, may this process drive
// the UI, what was on the screen, and everything VoiceOver said. Attached to the test result and
// printed to the job log. A probe that fails is reported, it never fails the test.

const run = promisify(execFile);
const PROBE_TIMEOUT_MS = 10_000;
const UI_SCRIPTING = 'tell application "System Events" to return UI elements enabled';
const APPLESCRIPT_FLAG = ['read', 'com.apple.VoiceOver4/default', 'SCREnableAppleScript'];

async function probe(file: string, args: string[]): Promise<string> {
  try {
    const { stdout } = await run(file, args, { timeout: PROBE_TIMEOUT_MS });
    return stdout.trim();
  } catch (error) {
    return `failed: ${error instanceof Error ? error.message.trim() : String(error)}`;
  }
}

/** What the test itself knows about its reader. */
export interface Heard {
  /** "running", or why the recorder process ended early. */
  recorder: string;
  /** Every phrase the recorder saw in this test, with the time it was first seen. */
  phrases: RawPhrase[];
  /** The log Guidepup kept itself, from the commands that ran with its own capture. */
  guidepupLog: string[];
}

interface VoiceOverState extends Heard {
  /** Process id of VoiceOver, or the reason pgrep found none. */
  voiceOverProcess: string;
  /** "true" when this process may use the accessibility API (TCC). */
  uiScriptingEnabled: string;
  /** "1" when VoiceOver may be controlled with AppleScript. */
  appleScriptFlag: string;
}

export async function attachDiagnostics(info: TestInfo, heard: Heard): Promise<void> {
  const failed = info.status !== info.expectedStatus;
  const state: VoiceOverState = {
    voiceOverProcess: await probe('/usr/bin/pgrep', ['-x', 'VoiceOver']),
    uiScriptingEnabled: await probe('/usr/bin/osascript', ['-e', UI_SCRIPTING]),
    appleScriptFlag: await probe('/usr/bin/defaults', APPLESCRIPT_FLAG),
    ...heard,
  };
  await info.attach('voiceover-state', { body: JSON.stringify(state, null, 2), contentType: 'application/json' });
  console.log(`[voiceover] state after "${info.title}" (${String(info.status)}): ${JSON.stringify(state)}`);
  if (!failed) return;

  const screen = info.outputPath('voiceover-screen.png');
  const captured = await probe('/usr/sbin/screencapture', ['-x', screen]);
  if (captured === '') await info.attach('voiceover-screen', { path: screen, contentType: 'image/png' });
  console.log(`[voiceover] screen after "${info.title}": ${captured || screen}`);
}
