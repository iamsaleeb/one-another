import { Geolocation } from "@capacitor/geolocation";
import { devicePosition } from "../lib/device";

jest.mock("@capacitor/geolocation", () => ({
  Geolocation: { getCurrentPosition: jest.fn() },
}));
const position = Geolocation.getCurrentPosition as jest.Mock;

it("asks once when two searches want the position at the same time", async () => {
  position.mockResolvedValue({
    coords: { latitude: -33.8163, longitude: 151.0034 },
  });
  const here = { latitude: -33.82, longitude: 151 };
  expect(await Promise.all([devicePosition(), devicePosition()])).toEqual([
    here,
    here,
  ]);
  expect(position).toHaveBeenCalledTimes(1);

  // A later search asks afresh.
  await devicePosition();
  expect(position).toHaveBeenCalledTimes(2);
});
