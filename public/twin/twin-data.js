/* Smart Green Building - digital twin model data.
   Floor rows, equipment positions and the 24-hour EMS dispatch sample are the
   project's own numbers, taken from the site's content record (KV SGB_DATA).
   Do not edit figures here without the same edit in the project data. */
export const DIMS = {"Oi": {"w": 48, "d": 34, "cx": 0, "cz": 0}, "cl": {"w": 32, "d": 18, "cx": 0, "cz": -4}, "Zy": {"w": 8, "d": 8, "cx": 0, "cz": -9}};

export const KPIS = {"md": 833.9, "designMd": 1000.6, "trafo": "2 \u00d7 800", "gen": 630, "rooms": 117} ;

export const LOAD_TABLE = [{"floor": "Basement", "kva": 20.4}, {"floor": "Ground", "kva": 42.4}, {"floor": "2nd", "kva": 53.1}, {"floor": "3rd (pool)", "kva": 23.6}, {"floor": "5th", "kva": 19.1}, {"floor": "Typical 6–17", "kva": 225.6}, {"floor": "Technical", "kva": 7.2}, {"floor": "Roof", "kva": 1.6}];

export const EMS_PARAMS = {"elzRated": 50, "elzMin": 5, "fcRated": 30, "fcMin": 3, "tankKg": 20, "eElz": 52, "eFc": 17, "lohMax": 95, "lohMin": 20, "loh0": 65};

export const EMS_SAMPLE = [{"hour": 0, "pv": 0, "load": 38, "elz": 0, "fc": 30, "grid": 8, "export": 0, "loh": 56.2}, {"hour": 1, "pv": 0, "load": 35, "elz": 0, "fc": 30, "grid": 5, "export": 0, "loh": 47.4}, {"hour": 2, "pv": 0, "load": 33, "elz": 0, "fc": 30, "grid": 3, "export": 0, "loh": 38.5}, {"hour": 3, "pv": 0, "load": 32, "elz": 0, "fc": 30, "grid": 2, "export": 0, "loh": 29.7}, {"hour": 4, "pv": 0, "load": 33, "elz": 0, "fc": 30, "grid": 3, "export": 0, "loh": 20.9}, {"hour": 5, "pv": 2, "load": 37, "elz": 0, "fc": 3, "grid": 32, "export": 0, "loh": 20}, {"hour": 6, "pv": 12, "load": 46, "elz": 0, "fc": 0, "grid": 34, "export": 0, "loh": 20}, {"hour": 7, "pv": 30, "load": 58, "elz": 0, "fc": 0, "grid": 28, "export": 0, "loh": 20}, {"hour": 8, "pv": 52, "load": 64, "elz": 0, "fc": 0, "grid": 12, "export": 0, "loh": 20}, {"hour": 9, "pv": 72, "load": 62, "elz": 10, "fc": 0, "grid": 0, "export": 0, "loh": 21}, {"hour": 10, "pv": 90, "load": 60, "elz": 30, "fc": 0, "grid": 0, "export": 0, "loh": 23.8}, {"hour": 11, "pv": 104, "load": 62, "elz": 42, "fc": 0, "grid": 0, "export": 0, "loh": 27.9}, {"hour": 12, "pv": 110, "load": 66, "elz": 44, "fc": 0, "grid": 0, "export": 0, "loh": 32.1}, {"hour": 13, "pv": 106, "load": 64, "elz": 42, "fc": 0, "grid": 0, "export": 0, "loh": 36.2}, {"hour": 14, "pv": 94, "load": 62, "elz": 32, "fc": 0, "grid": 0, "export": 0, "loh": 39.2}, {"hour": 15, "pv": 76, "load": 63, "elz": 13, "fc": 0, "grid": 0, "export": 0, "loh": 40.5}, {"hour": 16, "pv": 54, "load": 68, "elz": 0, "fc": 14, "grid": 0, "export": 0, "loh": 36.4}, {"hour": 17, "pv": 30, "load": 78, "elz": 0, "fc": 30, "grid": 18, "export": 0, "loh": 27.5}, {"hour": 18, "pv": 10, "load": 88, "elz": 0, "fc": 25.6, "grid": 52.4, "export": 0, "loh": 20}, {"hour": 19, "pv": 1, "load": 92, "elz": 0, "fc": 0, "grid": 91, "export": 0, "loh": 20}, {"hour": 20, "pv": 0, "load": 86, "elz": 0, "fc": 0, "grid": 86, "export": 0, "loh": 20}, {"hour": 21, "pv": 0, "load": 72, "elz": 0, "fc": 0, "grid": 72, "export": 0, "loh": 20}, {"hour": 22, "pv": 0, "load": 56, "elz": 0, "fc": 0, "grid": 56, "export": 0, "loh": 20}, {"hour": 23, "pv": 0, "load": 44, "elz": 0, "fc": 0, "grid": 44, "export": 0, "loh": 20}];

export const FLOORS = [
 {
  "id": "B",
  "code": "B-01",
  "level": -1,
  "name": "Basement — Power Room & Back-of-House",
  "type": "mep",
  "shape": "podium",
  "height": 4.5,
  "connectedKW": 210,
  "demandFactor": 0.55,
  "db": [
   "MDB",
   "SMDB-B",
   "MCC-Laundry"
  ],
  "lighting": 98,
  "sockets": 112,
  "designer": "M01",
  "status": "progress",
  "view": "Below grade",
  "notes": "2 × 800 kVA cast-resin transformers (11/0.4 kV), 630 kVA standby generator + ATS, MDB, laundry, stores, workshops, staff garage, fire pump (45 kW)."
 },
 {
  "id": "G",
  "code": "G-00",
  "level": 0,
  "name": "Ground — Main Lobby & Atrium",
  "type": "services",
  "shape": "podium",
  "height": 5,
  "connectedKW": 160,
  "demandFactor": 0.7,
  "db": [
   "SMDB-G",
   "DB-G1",
   "DB-G2",
   "EDB-G"
  ],
  "lighting": 66,
  "sockets": 94,
  "designer": "M01",
  "status": "progress",
  "view": "Street & waterfront",
  "notes": "Lobby & reception, all-day dining, Asian restaurant, bar/lounge, administration."
 },
 {
  "id": "F1",
  "code": "L-01",
  "level": 1,
  "name": "1st — Restaurants & Lounges",
  "type": "services",
  "shape": "podium",
  "height": 4.5,
  "connectedKW": 120,
  "demandFactor": 0.7,
  "db": [
   "DB-01A",
   "DB-01B",
   "EDB-01"
  ],
  "lighting": 50,
  "sockets": 70,
  "designer": "M02",
  "status": "progress",
  "view": "Waterfront",
  "notes": "Dining halls and lounges; dimmable scene lighting (DALI)."
 },
 {
  "id": "F2",
  "code": "L-02",
  "level": 2,
  "name": "2nd — Business Centre & Main Kitchen",
  "type": "services",
  "shape": "podium",
  "height": 4.5,
  "connectedKW": 185,
  "demandFactor": 0.65,
  "db": [
   "DB-02A",
   "DB-02-KIT",
   "EDB-02"
  ],
  "lighting": 70,
  "sockets": 115,
  "designer": "M02",
  "status": "progress",
  "view": "City",
  "notes": "Meeting rooms, business centre, finance/admin and the main kitchen (largest podium load)."
 },
 {
  "id": "F3",
  "code": "L-03",
  "level": 3,
  "name": "3rd — Fitness, Pool & Sky Bar",
  "type": "services",
  "shape": "podium",
  "height": 4.5,
  "connectedKW": 140,
  "demandFactor": 0.65,
  "db": [
   "DB-03",
   "DB-POOL",
   "EDB-03"
  ],
  "lighting": 62,
  "sockets": 78,
  "designer": "M03",
  "status": "progress",
  "view": "Sea view deck",
  "notes": "Fitness club, swimming & kids pools (IEC 60364-7-702 zones, supplementary bonding), changing rooms, sky bar."
 },
 {
  "id": "F4",
  "code": "T-04",
  "level": 4,
  "name": "Technical / MEP Plant Floor",
  "type": "mep",
  "shape": "tower",
  "height": 4,
  "connectedKW": 95,
  "demandFactor": 0.8,
  "db": [
   "SMDB-T",
   "MCC-AHU",
   "BMS-01"
  ],
  "lighting": 42,
  "sockets": 53,
  "designer": "M03",
  "status": "pending",
  "view": "Louvred plant floor",
  "notes": "AHUs, transfer pumps, electrical riser sub-main board, BMS / IoT gateway (ESP32 EMS head-end)."
 },
 {
  "id": "F5",
  "code": "L-05",
  "level": 5,
  "name": "Guest Floor (accessible room)",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 48,
  "demandFactor": 0.62,
  "db": [
   "DB-05",
   "EDB-05"
  ],
  "lighting": 9,
  "sockets": 39,
  "designer": "M04",
  "status": "progress",
  "view": "Sea view (south)",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F6",
  "code": "L-06",
  "level": 6,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-06",
   "EDB-06"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "City & sea view",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F7",
  "code": "L-07",
  "level": 7,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-07",
   "EDB-07"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "Sea view (south)",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F8",
  "code": "L-08",
  "level": 8,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-08",
   "EDB-08"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "City & sea view",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F9",
  "code": "L-09",
  "level": 9,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-09",
   "EDB-09"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "Sea view (south)",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F10",
  "code": "L-10",
  "level": 10,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-10",
   "EDB-10"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "City & sea view",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F11",
  "code": "L-11",
  "level": 11,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-11",
   "EDB-11"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "Sea view (south)",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F12",
  "code": "L-12",
  "level": 12,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-12",
   "EDB-12"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "City & sea view",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F13",
  "code": "L-13",
  "level": 13,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-13",
   "EDB-13"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "Sea view (south)",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F14",
  "code": "L-14",
  "level": 14,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-14",
   "EDB-14"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "City & sea view",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F15",
  "code": "L-15",
  "level": 15,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-15",
   "EDB-15"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "Sea view (south)",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F16",
  "code": "L-16",
  "level": 16,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-16",
   "EDB-16"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "City & sea view",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "F17",
  "code": "L-17",
  "level": 17,
  "name": "Typical Guest Floor",
  "type": "rooms",
  "shape": "tower",
  "height": 3.4,
  "connectedKW": 46,
  "demandFactor": 0.62,
  "db": [
   "DB-17",
   "EDB-17"
  ],
  "lighting": 9,
  "sockets": 37,
  "designer": "M04",
  "status": "progress",
  "view": "Sea view (south)",
  "notes": "9 rooms with balconies; room load ~ 4.2 kW: 1.5 kW water heater and 1.2 kW fan coil, both counted in the load sheet's EWH and HVAC lines, plus sockets and lighting. Key-card GRMS ready."
 },
 {
  "id": "R",
  "code": "R-18",
  "level": 18,
  "name": "Roof — HVAC Plant & PV Array",
  "type": "mep",
  "shape": "tower",
  "height": 3.2,
  "connectedKW": 360,
  "demandFactor": 0.75,
  "db": [
   "MCC-ROOF",
   "DB-PV",
   "DB-LMR"
  ],
  "lighting": 240,
  "sockets": 120,
  "designer": "M05",
  "status": "pending",
  "view": "360° skyline",
  "notes": "Air-cooled condensing units (~300 kW), lift machine room, rooftop PV strings & inverters."
 }
];
