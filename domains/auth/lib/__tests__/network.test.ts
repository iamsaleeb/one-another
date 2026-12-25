import { networkOf } from "../network";

describe("networkOf", () => {
  it("keeps an IPv4 address whole", () => {
    expect(networkOf("1.2.3.4")).toBe("1.2.3.4");
  });

  it("puts every address of an IPv6 /64 in one network", () => {
    const network = networkOf("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
    expect(networkOf("2001:db8:1:2::1")).toBe(network);
    expect(networkOf("2001:0DB8:0001:0002::")).toBe(network);
  });

  it("tells IPv6 networks apart", () => {
    expect(networkOf("2001:db8:1:2::1")).not.toBe(networkOf("2001:db8:1:3::1"));
    expect(networkOf("2001:db8::1")).not.toBe(networkOf("2001:db8:0:1::1"));
  });

  it("reads an IPv4 address written as IPv6", () => {
    expect(networkOf("::ffff:1.2.3.4")).toBe("1.2.3.4");
  });
});
