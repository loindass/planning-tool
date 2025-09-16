import {
  BASE_HOURS_PER_ASSOCIATE,
  calcAssocHours,
  sumRosterHours,
} from "../../src/utils/hours";

describe("hours utils", () => {
  test("exports the base hour constant", () => {
    expect(BASE_HOURS_PER_ASSOCIATE).toBe(6);
  });

  describe("calcAssocHours", () => {
    test("returns base hours when no adjustments provided", () => {
      expect(calcAssocHours({})).toBe(BASE_HOURS_PER_ASSOCIATE);
      expect(calcAssocHours()).toBe(BASE_HOURS_PER_ASSOCIATE);
    });

    test("applies increments and decrements", () => {
      const assoc = {
        earlyIn8: true,
        earlyIn830: true,
        earlyIn9: true,
        lc1: true,
        lc2: true,
        lc3: true,
        lc4: true,
      };
      const expected = parseFloat(
        (
          BASE_HOURS_PER_ASSOCIATE +
          2 +
          1.5 +
          1 -
          3.3 -
          1.5 -
          0.9 -
          0.3
        ).toFixed(2)
      );

      expect(calcAssocHours(assoc)).toBe(expected);
    });

    test("clamps to zero for call outs or negative totals", () => {
      expect(calcAssocHours({ callOut: true, earlyIn8: true })).toBe(0);
      expect(calcAssocHours({ nonStockFull: true, lc1: true })).toBe(0);
    });
  });

  describe("sumRosterHours", () => {
    test("sums hours for rows with names and ignores blanks", () => {
      const rows = [
        { name: "Alice", earlyIn8: true },
        { name: "   " },
        { name: "Bob", nonStockHalf: true },
      ];

      const expected =
        calcAssocHours({ earlyIn8: true }) +
        calcAssocHours({ nonStockHalf: true });

      expect(sumRosterHours(rows)).toBe(expected);
    });

    test("handles missing or undefined rows gracefully", () => {
      expect(sumRosterHours()).toBe(0);
      expect(sumRosterHours([undefined, { name: "" }])).toBe(0);
    });
  });
});
