import { db } from '../db';
import { useKeptQuery } from './liveCache';
import type { Settings } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  level: null,
  dailyGoal: 20,
  inputMode: 'keyboard',
  blankMatchesLength: true,
  autoCheck: true,
  autoSpeak: true,
  speechRate: 'real',
  newWordDifficulty: 'normal',
  speechLevel: 'loose',
  handsFreeWait: 'short',
  handsFreeAudio: 'play',
  reviewRatio: 'normal',
  ttsVolume: 1,
  sfxVolume: 1,
  keySoundVolume: 1,
  keyVibrate: true,
  streakVibrate: true,
  muteStart: false,
  theme: 'system',
  nickname: '준영',
  grammarGoal: 10,
  grammarLevel: null,
  listeningGoal: 10,
  listeningLevel: null,
  listeningMode: 'mc',
  listeningInput: 'voice',
  listeningSpeed: 'real',
  grammarReview: 'base',
  grammarHaptic: true,
  grammarSpeakUp: true,
  grammarSpeakDown: true,
  listeningWait: 'short',
  listeningKeyHints: true,
  studyTheme: 'dino',
  voiceAccent: 'us',
  voiceGender: 'random',
  notifyStudy: false,
  notifyTime: '20:00',
  dndOn: false,
  dndFrom: '23:00',
  dndTo: '07:00',
  homeMode: 'vocab',
  exprGoal: 15,
  exprCourse: null,
  talkGoal: 10,
  talkLevel: 'B1',
  talkInput: 'keyboard',
};

async function read(): Promise<Settings> {
  const row = await db.kv.get('settings');
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings> | undefined) ?? {}) };
}

/** 설정은 앱이 켜져 있는 동안 계속 들고 있는다 — 화면을 옮길 때마다 '불러오는 중'으로 비어 보이지 않게 */
export function useSettings(): Settings | undefined {
  return useKeptQuery('settings', read);
}

export const getSettings = read;

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const cur = await read();
  await db.kv.put({ key: 'settings', value: { ...cur, ...patch } });
}
