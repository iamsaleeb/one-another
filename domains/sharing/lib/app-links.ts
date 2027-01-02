// The files that prove to a phone that the site and the app belong together, so
// that it hands links to the app. Android's list of these paths is in
// AndroidManifest.xml.
export const APP_LINK_PATHS = [
  "/events/",
  "/series/",
  "/churches/",
  "/organisers/",
];

// Google Play signs its copies with one key and we sign ours with another, so
// there can be several fingerprints, separated by commas.
export function androidAssetLinks(env: {
  ANDROID_APP_ID?: string;
  ANDROID_CERT_FINGERPRINTS?: string;
}): object[] | null {
  const fingerprints = (env.ANDROID_CERT_FINGERPRINTS ?? "")
    .split(",")
    .map((fingerprint) => fingerprint.trim())
    .filter(Boolean);
  if (!env.ANDROID_APP_ID || fingerprints.length === 0) return null;
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: env.ANDROID_APP_ID,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];
}

// `APPLE_APP_ID` is the team's id, a dot and the app's bundle id.
export function appleAppSiteAssociation(env: {
  APPLE_APP_ID?: string;
}): object | null {
  if (!env.APPLE_APP_ID) return null;
  return {
    applinks: {
      details: [
        {
          appIDs: [env.APPLE_APP_ID],
          components: APP_LINK_PATHS.map((path) => ({ "/": `${path}*` })),
        },
      ],
    },
  };
}
