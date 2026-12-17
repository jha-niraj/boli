// @repo/sarvamai/speakers - Bulbul v3's voices. Browser-safe (no key, no fetch): a settings screen imports it directly.

/**
 * Bulbul v3 speakers, as Sarvam's text-to-speech docs list them (read 2026-12-17, docs.sarvam.ai "change the speaker
 * voice"). Every v3 voice speaks every TTS language, so one list serves Nepali (in a Hindi voice) and English. Names
 * are case-sensitive and lowercase in a request; `label` is for screens.
 */
export const BULBUL_V3_SPEAKERS = [
    { id: 'shubh', label: 'Shubh', gender: 'male' },
    { id: 'aditya', label: 'Aditya', gender: 'male' },
    { id: 'rahul', label: 'Rahul', gender: 'male' },
    { id: 'rohan', label: 'Rohan', gender: 'male' },
    { id: 'amit', label: 'Amit', gender: 'male' },
    { id: 'dev', label: 'Dev', gender: 'male' },
    { id: 'ratan', label: 'Ratan', gender: 'male' },
    { id: 'varun', label: 'Varun', gender: 'male' },
    { id: 'manan', label: 'Manan', gender: 'male' },
    { id: 'sumit', label: 'Sumit', gender: 'male' },
    { id: 'kabir', label: 'Kabir', gender: 'male' },
    { id: 'aayan', label: 'Aayan', gender: 'male' },
    { id: 'ashutosh', label: 'Ashutosh', gender: 'male' },
    { id: 'advait', label: 'Advait', gender: 'male' },
    { id: 'anand', label: 'Anand', gender: 'male' },
    { id: 'tarun', label: 'Tarun', gender: 'male' },
    { id: 'sunny', label: 'Sunny', gender: 'male' },
    { id: 'mani', label: 'Mani', gender: 'male' },
    { id: 'gokul', label: 'Gokul', gender: 'male' },
    { id: 'vijay', label: 'Vijay', gender: 'male' },
    { id: 'mohit', label: 'Mohit', gender: 'male' },
    { id: 'rehan', label: 'Rehan', gender: 'male' },
    { id: 'soham', label: 'Soham', gender: 'male' },
    { id: 'ritu', label: 'Ritu', gender: 'female' },
    { id: 'priya', label: 'Priya', gender: 'female' },
    { id: 'neha', label: 'Neha', gender: 'female' },
    { id: 'pooja', label: 'Pooja', gender: 'female' },
    { id: 'simran', label: 'Simran', gender: 'female' },
    { id: 'kavya', label: 'Kavya', gender: 'female' },
    { id: 'ishita', label: 'Ishita', gender: 'female' },
    { id: 'shreya', label: 'Shreya', gender: 'female' },
    { id: 'roopa', label: 'Roopa', gender: 'female' },
    { id: 'tanya', label: 'Tanya', gender: 'female' },
    { id: 'shruti', label: 'Shruti', gender: 'female' },
    { id: 'suhani', label: 'Suhani', gender: 'female' },
    { id: 'kavitha', label: 'Kavitha', gender: 'female' },
    { id: 'rupali', label: 'Rupali', gender: 'female' },
] as const satisfies readonly { id: string; label: string; gender: 'male' | 'female' }[]

export type BulbulSpeaker = (typeof BULBUL_V3_SPEAKERS)[number]['id']

/** Sarvam's own default for bulbul:v3 (what a request without `speaker` gets). */
export const BULBUL_V3_DEFAULT_SPEAKER: BulbulSpeaker = 'shubh'

export const BULBUL_V3_SPEAKER_IDS: readonly BulbulSpeaker[] = BULBUL_V3_SPEAKERS.map((s) => s.id)

export function isBulbulSpeaker(v: string): v is BulbulSpeaker {
    return (BULBUL_V3_SPEAKER_IDS as readonly string[]).includes(v)
}
