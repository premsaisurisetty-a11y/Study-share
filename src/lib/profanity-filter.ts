// Common inappropriate words filter
const INAPPROPRIATE_WORDS = [
  'fuck', 'shit', 'ass', 'bitch', 'damn', 'crap', 'bastard',
  'dick', 'cock', 'pussy', 'whore', 'slut', 'nigger', 'faggot',
  'retard', 'cunt', 'piss', 'prick', 'asshole', 'motherfucker',
  'bullshit', 'dumbass', 'jackass', 'dickhead', 'shithead'
];

// Create regex patterns for each word (case insensitive, with word boundaries)
const createPattern = (word: string) => {
  // Handle variations like f*ck, fu*k, f**k, etc.
  const escapedWord = word.split('').join('[^a-zA-Z]*');
  return new RegExp(`\\b${escapedWord}\\b`, 'gi');
};

export function containsInappropriateContent(text: string): boolean {
  const normalizedText = text.toLowerCase();
  
  for (const word of INAPPROPRIATE_WORDS) {
    if (normalizedText.includes(word)) {
      return true;
    }
    // Check for variations with special characters
    const pattern = createPattern(word);
    if (pattern.test(text)) {
      return true;
    }
  }
  
  return false;
}

export function validateUsername(username: string): { valid: boolean; message?: string } {
  if (!username || username.length < 3) {
    return { valid: false, message: 'Username must be at least 3 characters' };
  }
  
  if (username.length > 20) {
    return { valid: false, message: 'Username must be less than 20 characters' };
  }
  
  // Only allow alphanumeric and underscores
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return { valid: false, message: 'Username can only contain letters, numbers, and underscores' };
  }
  
  if (containsInappropriateContent(username)) {
    return { valid: false, message: 'Username contains inappropriate content' };
  }
  
  return { valid: true };
}

export function validateFileName(fileName: string): { valid: boolean; message?: string } {
  if (!fileName || fileName.length < 1) {
    return { valid: false, message: 'File name is required' };
  }
  
  if (fileName.length > 100) {
    return { valid: false, message: 'File name must be less than 100 characters' };
  }
  
  if (containsInappropriateContent(fileName)) {
    return { valid: false, message: 'File name contains inappropriate content' };
  }
  
  return { valid: true };
}
