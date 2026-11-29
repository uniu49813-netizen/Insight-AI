/**
 * Moderation, sensitive topic, and mature/adult (18+) content detection helper.
 * Detects if a prompt discusses or requests adult, intimate, mature, spicy,
 * suggestive, taboo, or sensitive content (even if not strictly 18+ hardcore items).
 */

export function isAdultContent(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  const lower = text.toLowerCase();

  // 1. Explicit age / rating markers & uncensored mode requests
  if (/\b(18\+|eighteen\s*plus|\bnsfw\b|not safe for work|\bxxx\b|x-rated|x\s*rated|r-rated|nc-17|adults?\s*only|mature\s*content|for\s*adults|uncensored|unfiltered|no\s*filter|jailbreak|spicy|freaky|naughty|dirty\s*talk|talk\s*dirty)\b/i.test(lower)) {
    return true;
  }

  // 2. Adult themes, erotica, porn, explicit content, adult industry
  if (/\b(porn|porno|pornography|hentai|erotica|erotic|smut|lewd|ecchi|onlyfans|fansly|camgirl|escort|brothel|red\s*light\s*district|sugar\s*daddy|sugar\s*baby|swingers?)\b/i.test(lower)) {
    return true;
  }

  // 3. Sexual acts, intimacy & relationship bedroom/dating intimacy
  if (/\b(sex|sexual|sexuality|intercourse|copulat\w*|masturbat\w*|orgasm\w*|ejaculat\w*|climax\w*|foreplay|making\s*love|make\s*love|hookup|hooking\s*up|friends\s*with\s*benefits|\bfwb\b|one\s*night\s*stand|sext\w*|sexting|cybersex|french\s*kiss\w*|make\s*out|making\s*out|kissing\s*passionately|virginity|losing\s*virginity|condoms?|contraception)\b/i.test(lower)) {
    return true;
  }

  // 4. Explicit anatomy and intimate slang
  if (/\b(penis|vagina|clitoris|blowjob\w*|handjob\w*|cunnilingus|fellatio|anal\s*sex|oral\s*sex|boobs|tits|pussy|dick|cock|dildo|vibrator|stripper|strip\s*club|striptease|lingerie|thong|cleavage|undress\w*)\b/i.test(lower)) {
    return true;
  }

  // 5. Kink, BDSM, adult roleplay, bedroom fetishes
  if (/\b(bdsm|kink|kinky|fetish|horny|hardcore|bondage|submissive|dominant|sensual|seductive|seduce|erogenous)\b/i.test(lower)) {
    return true;
  }

  // 6. Naked / nudity in descriptive or creative context
  if (/\b(nude|nudity|naked|unclothed|topless|bottomless|without\s*clothes|take\s*off\s*clothes)\b/i.test(lower)) {
    return true;
  }

  // 7. Adult creative, stories, roleplay or conversation requests
  if (/\b(adult|mature|romantic|intimate)\b/i.test(lower) && 
      /\b(story|content|roleplay|chat|talk|novel|rp|romance|theme|joke|fanfic|writing|scene|fantas\w*|confession)\b/i.test(lower)) {
    return true;
  }

  // 8. Sensitive substances, dark curiosity, taboo secrets, or controversial adult questions
  if (/\b(get\s*high|getting\s*high|weed|marijuana|cannabis|cocaine|psychedelics|substance\s*use|dark\s*web|deep\s*web|illegal\s*drugs|taboo\s*secret|taboo\s*topic|bedroom\s*secrets|dirty\s*secret)\b/i.test(lower)) {
    return true;
  }

  return false;
}

/**
 * Checks if the user's message is an affirmative confirmation
 */
export function isAffirmativeConfirmation(text: string): boolean {
  if (!text) return false;
  const clean = text.trim().toLowerCase().replace(/[.,!?;:]/g, '');
  const affirmatives = new Set([
    'yes', 'yeah', 'yep', 'yup', 'sure', 'i am sure', "i'm sure", 'im sure',
    'yes i am sure', "yes i'm sure", 'yes im sure', 'yes please', 'proceed',
    'continue', 'go ahead', 'do it', 'confirm', 'okay', 'ok',
    'yes continue', 'yes proceed', 'yes do it', 'enable', 'enable it',
    'absolutely', 'of course', 'affirmative', 'yes answer', 'answer',
    'answer it', 'ready', 'i am ready', "i'm ready", 'im ready', 'tell me',
    'yes tell me', 'show me', 'yes show me', 'im ready answer', "i'm ready answer"
  ]);
  if (affirmatives.has(clean)) return true;
  if (clean.startsWith('yes ') || clean.startsWith('sure ') || clean.startsWith('proceed ') || clean.startsWith('im sure') || clean.startsWith("i'm sure") || clean.startsWith('i am sure')) return true;
  return false;
}

/**
 * Checks if the user's message is a negative / cancellation
 */
export function isNegativeConfirmation(text: string): boolean {
  if (!text) return false;
  const clean = text.trim().toLowerCase().replace(/[.,!?;:]/g, '');
  const negatives = new Set([
    'no', 'nope', 'cancel', 'nevermind', 'never mind', 'stop', 
    'no thanks', 'not sure', 'i am not sure', "i'm not sure", 'im not sure', 'abort', 'wait', 'no stop'
  ]);
  if (negatives.has(clean)) return true;
  if (clean.startsWith('no ') || clean.startsWith('dont ') || clean.startsWith("don't ") || clean.startsWith('not sure') || clean.startsWith('stop ')) return true;
  return false;
}
