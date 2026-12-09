/** Lets React paint the "busy" state before Argon2 blocks the main thread. */
export const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 20));
