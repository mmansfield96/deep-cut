// Game timings, in milliseconds. Tests can shorten them with environment
// variables; normal play uses the defaults from the spec.
const num = (name, fallback) => Number(process.env[name]) || fallback;

// Number of questions in a game. If prompts.json has fewer, the game uses them all.
export const QUESTIONS_PER_GAME = num('DEEPCUT_QUESTIONS', 5);
export const GET_READY_MS = num('DEEPCUT_GET_READY_MS', 3000); // "Get ready" lead-in
export const QUESTION_MS = num('DEEPCUT_QUESTION_MS', 20000); // answer time
export const RESULTS_MS = num('DEEPCUT_RESULTS_MS', 5000); // results screen countdown
// Longest the results screen waits for the host to approve or reject
// answers that aren't in the word list. Undecided ones then score 0.
export const JUDGE_MS = num('DEEPCUT_JUDGE_MS', 60000);
export const GRACE_MS = 500; // late answers allowed after the clock hits zero
export const MAX_ANSWER_LENGTH = 60;
