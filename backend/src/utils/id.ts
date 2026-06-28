// 5-character alphanumeric ID generation.
// Alphabet excludes easily-confused characters (0/O, 1/I/L) for readability.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ID_LENGTH = 5;

export function generateId(length = ID_LENGTH): string {
  let id = '';
  for (let i = 0; i < length; i++) {
    id += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
  }
  return id;
}

// Generates an ID that is not already taken, using the provided existence check.
export async function generateUniqueId(
  exists: (id: string) => Promise<boolean>,
  length = ID_LENGTH
): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const id = generateId(length);
    if (!(await exists(id))) {
      return id;
    }
  }
  throw new Error('Failed to generate a unique id after several attempts');
}
