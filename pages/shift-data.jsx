// pages/shift-data.jsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useRouter } from "next/router";
import { toast } from "react-toastify";

import Tabs from "../components/Tabs";
import styles from "./ShiftData.module.css";

import { sumRosterHours } from "../src/utils/hours";
import { addDays, isoToday, parseISODate } from "../src/utils/date";

/* ----------------------- Constants ----------------------- */
const ALL_DEPS = [
  "Foods","Liquids","Candy","Wine","Dairy","97 Wall","Frozen","Infants",
  "Paper","Chem","Pets","OTC","HBA","Beauty",
  "Stationary","Crafts","Celebration","Home Decor","Bath & Shower",
  "Bedding","Closet Organization","Auto","Hardware","Motor Oil","Paint",
  "Sporting","Kitchen & Dining","Furniture & Luggage","Toys",
  "L&G","Seasonal","Apparel",
];

const FNC_DEPS = [
  "Foods","Liquids","Candy","Wine","Dairy","97 Wall","Frozen","Infants",
  "Paper","Chem","Pets","OTC","HBA","Beauty",
];

const GM_DEPS = [
  "Stationary","Crafts","Celebration","Home Decor","Bath & Shower",
  "Bedding","Closet Organization","Auto","Hardware","Motor Oil","Paint",
  "Sporting","Kitchen & Dining","Furniture & Luggage","Toys","L&G",
  "Seasonal","Apparel",
];

const defaultRateMap = Object.fromEntries(ALL_DEPS.map((d) => [d, 70]));
const defaultWorkload = Object.fromEntries(
  ALL_DEPS.map((d) => [d, { cases: 0, breakCases: 0, hours: 0 }])
);

const fmt = (n, d = 2) =>
  typeof n === "number" && !Number.isNaN(n) ? n.toFixed(d) : "";

/* ----------------------- Helpers ----------------------- */
const makeDefaultDoc = (date) => ({
  id: `shiftdata-${date}`,
  date,
  siteId: "NH-01",
  cph: { ...defaultRateMap },
  bcph: { ...defaultRateMap },
  workloadData: JSON.parse(JSON.stringify(defaultWorkload)),
  totals: { assocHours: 0, workloadHours: 0, gap: 0 },
  metrics: { hoursPVA: 0, callOutPct: 0 },
  notWorked: [],
  freight: { fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0 },
  version: 1,
});

/* ----------------------- Component ----------------------- */
export default function ShiftDataPage() {
  const router = useRouter();
  const qDate = parseISODate(router.query.date);

  // Day selection
  const [date, setDate] = useState(qDate || isoToday());
  const [loading, setLoading] = useState(false);

  // Core state
  const [totalAssociateHours, setTotalAssociateHours] = useState(0);
  const [totalWorkLoadHours, setTotalWorkLoadHours] = useState(0);
  const [associateHoursToWorkLoad, setAssociateHoursToWorkLoad] = useState(0);

  const [cph, setCph] = useState({ ...defaultRateMap });
  const [bcph, setBcph] = useState({ ...defaultRateMap });
  const [workloadData, setWorkloadData] = useState(
    JS
