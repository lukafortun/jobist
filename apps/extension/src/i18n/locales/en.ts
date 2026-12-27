/**
 * English: the default locale, and the reference for the others. Every key exists here; other locales can lack some,
 * which then show in English. Same rules as the web app's (apps/web/src/i18n/locales).
 */
export const en = {
  common: {
    loading: 'Loading…',
    language: 'Language',
    logIn: 'Log in',
    logOut: 'Log out',
    lock: 'Lock',
    password: 'Password',
    derivingKeys: 'Deriving keys…',
  },

  theme: {
    toDark: 'Switch to dark mode',
    toLight: 'Switch to light mode',
  },

  connect: {
    title: 'Connect to your Jobist',
    text: 'The address of your Jobist server: jobist.org, or your own. The extension only gets access to this site.',
    server: 'Server',
    submit: 'Connect',
    busy: 'Connecting…',
  },

  login: {
    server: 'to {server}',
    email: 'Email',
    otherServer: 'Use another server',
  },

  unlock: {
    title: 'Unlock',
    account: '{email} on {server}',
  },

  vault: {
    open: 'Open the vault',
    noPosting: 'Open a job posting to save it.',
    reading: 'Reading the page…',
    alreadySaved: 'Already in your vault',
    saveAnother: 'Save another application',
  },

  save: {
    company: 'Company',
    position: 'Position',
    location: 'Location',
    salary: 'Salary',
    status: 'Status',
    appliedAt: 'Applied on',
    description: 'Description',
    notes: 'Notes',
    descriptionFound: {
      one: 'The posting’s description is saved too ({count} character).',
      other: 'The posting’s description is saved too ({count} characters).',
    },
    missing: 'Not found on this page.',
    missingDescription: 'Not found on this page: copy it from there and paste it here.',
    incomplete: 'Not saved yet: this page did not give everything. Check the fields, then save.',
    submit: 'Save this posting',
    again: 'Save again',
    busy: 'Saving…',
    done: 'Saved to your vault.',
  },

  calendar: {
    pick: 'Pick a date',
    previous: 'Previous month',
    next: 'Next month',
    today: 'Today',
    clear: 'Clear',
  },

  update: {
    appliedOn: 'Applied on {date}',
    edit: 'Edit',
    cancel: 'Cancel',
    submit: 'Save',
    busy: 'Saving…',
    done: 'Changes saved.',
    newerVersion: 'Saved by a newer version of Jobist: update the extension to edit it.',
  },

  statuses: {
    saved: 'Saved',
    applied: 'Applied',
    interview: 'Interview',
    offer: 'Offer',
    accepted: 'Accepted',
    rejected: 'Rejected',
    withdrawn: 'Withdrawn',
  },

  errors: {
    // By code of VaultError.
    vault: {
      invalid_server_url: 'Enter the address of your Jobist server, e.g. jobist.example.com (HTTPS).',
      permission_denied: 'The extension needs access to your server to reach it.',
      not_a_jobist_server: 'No Jobist server answers at this address.',
      server_unreachable:
        'Nothing answers at this address. Check it, and whether it starts with http:// or https:// (a local stack usually is http://localhost:8080).',
      not_connected: 'Choose your Jobist server first.',
      not_logged_in: 'Log in first.',
      locked: 'The vault is locked.',
      wrong_password: 'Incorrect password.',
      logged_out: 'This browser was logged out. Log in again.',
    },
    invalidCredentials: 'Incorrect email or password.',
    tooManyRequests: 'Too many attempts. Wait a minute and try again.',
    revisionConflict: 'This application was changed elsewhere. Close and reopen the extension to get the latest version.',
    server: 'Server error ({status} {code}).',
    contentTooLarge: 'This application is too large to be saved: shorten the description or the notes.',
    unreachable: 'Server unreachable.',
    unexpected: 'Unexpected error.',
    unexpectedDetail: 'Unexpected error: {message}',
  },
};
