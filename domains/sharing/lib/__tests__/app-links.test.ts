import { androidAssetLinks } from "../app-links";

describe("androidAssetLinks", () => {
  const ANDROID_APP_ID = "com.oneanother.mobile.staging";

  it("lets the app, signed with any of the keys, open our links", () => {
    expect(
      androidAssetLinks({
        ANDROID_APP_ID,
        ANDROID_CERT_FINGERPRINTS: "AA:BB, CC:DD ,",
      })
    ).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: ANDROID_APP_ID,
          sha256_cert_fingerprints: ["AA:BB", "CC:DD"],
        },
      },
    ]);
  });

  it.each([
    {},
    { ANDROID_APP_ID },
    { ANDROID_CERT_FINGERPRINTS: "AA:BB" },
    { ANDROID_APP_ID, ANDROID_CERT_FINGERPRINTS: " , " },
  ])("is nothing until it is set up: %p", (env) => {
    expect(androidAssetLinks(env)).toBeNull();
  });
});
