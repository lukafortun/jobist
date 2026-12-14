/**
 * English: the default locale, and the reference for the others. Every key exists here; other locales can lack some,
 * which then show in English.
 *
 * Messages are grouped by screen. `{name}` placeholders are filled by `t(key, { name })`; an object with `one` /
 * `other` (and optionally `zero`) is a plural, picked from the `count` parameter.
 */
export const en = {
  common: {
    appName: 'Jobist',
    loading: 'Loading…',
    language: 'Language',
  },

  errors: {
    invalidCredentials: 'Incorrect email or password.',
    wrongPassword: 'Incorrect password.',
    accountExists: 'An account already exists with this email.',
    registrationClosed: 'Registration is closed on this instance.',
    tooManyRequests: 'Too many attempts. Wait a minute and try again.',
    invalidVerificationToken: 'This link is invalid or has expired. Sign up again to get a new one.',
    invalidData: 'Invalid data.',
    invalidContent: 'Some fields are invalid.',
    revisionConflict: 'This application was changed elsewhere (another tab or device). Reload the page to get the latest version.',
    notFound: 'This application no longer exists.',
    contentTooLarge: 'This application is too large to be saved: shorten the description or the notes.',
    server: 'Server error ({status} {code}).',
    unreachable: 'Server unreachable.',
    unexpected: 'Unexpected error.',
  },

  landing: {
    nav: {
      label: 'Main',
      features: 'Features',
      selfHosting: 'Self-hosting',
      extension: 'Extension',
    },
    openVault: 'Open vault',
    getExtension: 'Get the extension',
    hero: {
      title: 'Track your job search, without the headache.',
      lead: 'Add a job posting in one click from HelloWork, LinkedIn or Welcome to the Jungle, then follow each application from sending to reply.',
    },
    features: {
      title: 'Everything you need, nothing you don’t',
      list: {
        title: 'One list',
        text: 'Every application with its status, salary and notes, from the first bookmark to the signed offer.',
      },
      anySite: {
        title: 'From any site',
        text: 'The browser extension saves a job posting in one click and tells you if you have already applied.',
      },
      secure: {
        title: 'Your data, secured',
        text: 'Encrypted in your browser with a key derived from your password. The server stores your data but cannot read it.',
      },
    },
    selfHosting: {
      title: 'Your own instance, for more control',
      text: 'A Docker image, a few environment variables, and your tracker runs on your server, your cluster or a small VPS.',
      commands: 'Installation commands',
    },
    footer: {
      tagline: 'Jobist · Open source',
      github: 'GitHub',
      docs: 'Documentation',
    },
  },

  auth: {
    login: {
      title: 'Log in',
      subtitle: 'Your data is decrypted in this browser, never on the server.',
      submit: 'Log in',
      prompt: 'No account yet?',
      switch: 'Create an account',
    },
    register: {
      title: 'Sign up',
      subtitle: 'Your password never leaves your browser: it is what encrypts your data.',
      submit: 'Sign up',
      prompt: 'Already have an account?',
      switch: 'Log in',
    },
    email: 'Email',
    password: 'Password',
    validation: {
      emailRequired: 'Enter your email address.',
      emailInvalid: 'This does not look like an email address. Expected format: name@example.com.',
      emailTooLong: 'This email address is too long (254 characters at most).',
      passwordRules: 'Your password must:',
      passwordLength: 'Be at least {min} characters long ({count}/{min})',
      passwordUppercase: 'Contain an uppercase letter',
      passwordLowercase: 'Contain a lowercase letter',
      passwordDigit: 'Contain a digit',
      passwordSpecial: 'Contain a special character (! @ # - …)',
      confirmRequired: 'Type your password again.',
      confirmMatch: 'Passwords match.',
      met: 'met',
      unmet: 'not met',
    },
    confirmPassword: 'Confirm password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    passwordMismatch: 'Passwords do not match.',
    deriving: 'Deriving keys…',
    recoveryKey: {
      created: 'Account created',
      createdAdmin: 'Account created (administrator)',
      explanation:
        'Here is your recovery key. It lets you get your data back if you forget your password. Write it down somewhere safe: it will never be shown again, and no one can retrieve it for you.',
      meanwhile:
        'Meanwhile, here is your recovery key. It lets you get your data back if you forget your password. Write it down somewhere safe: it will never be shown again, and no one can retrieve it for you.',
      label: 'Recovery key',
      copy: 'Copy',
      copied: 'Copied',
      confirm: 'I have saved my recovery key somewhere safe.',
      continue: 'Continue',
    },
    checkEmail: {
      title: 'Check your inbox',
      text: 'We sent a link to {email}. Open it to activate your account. (If this address already has an account, you will get an email saying so instead.)',
    },
    emailVerified: {
      title: 'Email confirmed',
      failed: 'Activation failed',
      ready: 'Your account is ready. You can now log in.',
    },
    unlock: {
      title: 'Unlock',
      text: 'Logged in as {email}. Enter your password to unlock your data.',
      submit: 'Unlock',
      notYou: 'Not you?',
    },
  },

  vault: {
    nav: {
      label: 'Vault',
      applications: 'Applications',
      saved: 'Saved postings',
      stats: 'Statistics',
      settings: 'Settings',
      // Under the icons of the small-screen bar: one short word, found in the full name.
      short: { applications: 'Applications', saved: 'Saved', stats: 'Statistics', settings: 'Settings' },
    },
    status: {
      title: 'Vault unlocked',
      text: 'Your data is encrypted in this browser.',
    },
    lock: 'Lock',
    logOut: 'Log out',
    comingSoon: 'Coming soon.',
  },

  settings: {
    account: 'Account',
  },

  applications: {
    title: 'My applications',
    count: { zero: 'No application tracked yet', one: '{count} application tracked', other: '{count} applications tracked' },
    savedTitle: 'Saved postings',
    savedCount: { zero: 'No saved posting yet', one: '{count} saved posting', other: '{count} saved postings' },
    search: 'Search a company, a position…',
    add: 'Add a posting',
    filters: 'Filter by status',
    statusOf: 'Status of {company}',
    all: 'All',
    loading: 'Loading applications…',
    empty: 'Nothing here yet. Add your first posting to start tracking.',
    noMatch: 'No application matches this search.',
    undecryptable: 'Unable to decrypt this application.',
    columns: {
      company: 'Company',
      status: 'Status',
      position: 'Position',
      url: 'URL',
      location: 'Location',
      salary: 'Salary',
      appliedAt: 'Applied on',
    },
    form: {
      title: 'Add a posting',
      editTitle: 'Edit the application',
      close: 'Close',
      cancel: 'Cancel',
      company: 'Company',
      position: 'Position',
      status: 'Status',
      url: 'Posting URL',
      location: 'Location',
      salary: 'Salary',
      appliedAt: 'Applied on',
      description: 'Job description',
      descriptionHint: 'Paste the full text of the posting: you keep it even if the posting is taken down.',
      notes: 'Notes',
      duplicate: 'This posting is already saved: {names}. Submit again to add it anyway.',
      add: 'Add',
      addAnyway: 'Add anyway',
      save: 'Save',
      saveAnyway: 'Save anyway',
      saving: 'Saving…',
    },
    detail: {
      details: 'Details',
      open: 'Details of {company}',
      close: 'Close',
      edit: 'Edit',
      delete: 'Delete',
      confirmDelete: 'Delete this application permanently? This cannot be undone.',
      confirm: 'Delete permanently',
      deleting: 'Deleting…',
      newerVersion: 'Saved by a newer version of Jobist: update the app to edit it.',
    },
    status: {
      saved: 'Saved',
      applied: 'Applied',
      interview: 'Interview',
      offer: 'Offer',
      accepted: 'Accepted',
      rejected: 'Rejected',
      withdrawn: 'Withdrawn',
    },
  },
};
