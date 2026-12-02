import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

// VoiceOver has no speech events: all it offers is its last phrase (AppleScript). Starting
// osascript for every question takes 100 to 300 ms on the CI runner, long enough for an
// announcement to be spoken and replaced, for example by "collapsed", without ever being seen.
// So one osascript process stays up for the whole test, asks about fifty times a second and
// writes a line whenever the phrase changes.

const OSASCRIPT = '/usr/bin/osascript';
/** `log` writes one line to stderr, at once. A phrase with line breaks becomes one line. */
const RECORDER = `
set previous to ""
repeat
	try
		if application "VoiceOver" is running then
			with timeout of 2 seconds
				tell application "VoiceOver" to set phrase to (content of last phrase) as text
			end timeout
			if phrase is not previous then
				set previous to phrase
				set AppleScript's text item delimiters to {linefeed, return}
				set parts to text items of phrase
				set AppleScript's text item delimiters to " "
				log (parts as text)
			end if
		end if
	end try
	delay 0.02
end repeat
`;

/** The same clean-up Guidepup applies to a VoiceOver phrase. */
const clean = (phrase: string): string =>
  phrase
    .trim()
    .replace(/^missing value$/, '')
    .replaceAll('@VOModifier()', 'Control-Option')
    .replace(/\s\s+/g, ' ');

/** One phrase as VoiceOver reported it, with the time since the recorder started. */
export interface RawPhrase {
  ms: number;
  phrase: string;
}

export interface Recorder {
  /** The phrases that arrived since the last call, in order. */
  take(): string[];
  /** Every phrase since the start, never cleared. For diagnostics. */
  all(): RawPhrase[];
  /** Why the recorder process ended, if it did. A recorder that is gone hears nothing. */
  ended(): string | undefined;
  stop(): void;
}

export function record(): Recorder {
  const startedAt = Date.now();
  const all: RawPhrase[] = [];
  let taken = 0;
  let ended: string | undefined;

  const child = spawn(OSASCRIPT, ['-e', RECORDER], { stdio: ['ignore', 'ignore', 'pipe'] });
  createInterface({ input: child.stderr }).on('line', (line) => {
    const phrase = clean(line);
    if (phrase && phrase !== all.at(-1)?.phrase) all.push({ ms: Date.now() - startedAt, phrase });
  });
  child.on('error', (error) => (ended = `could not start: ${error.message}`));
  child.on('exit', (code, signal) => (ended = `exit code ${String(code)}, signal ${String(signal)}`));

  return {
    take() {
      const fresh = all.slice(taken).map((entry) => entry.phrase);
      taken = all.length;
      return fresh;
    },
    all: () => [...all],
    ended: () => ended,
    stop: () => void child.kill(),
  };
}
