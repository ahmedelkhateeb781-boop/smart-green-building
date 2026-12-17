/**
 * Smart Green Building — Graduation Project Web Application
 * Core Data Store, State Management, and Persistence Engine
 * Source of Truth based on SmartGreenBuilding_Dashboard.html & PowerBI_Data
 */

(function (window) {
  'use strict';

  // Base Data Model (Frozen Baseline & Default System State)
  const BASE_PROJECT_DATA = {
    meta: {
      title: "Smart Green Building: Integrated Electrical Design with PV, IoT-Based Energy Management, and Green Hydrogen Integration",
      titleAr: "مبنى أخضر ذكي: تصميم كهربي متكامل مع الطاقة الشمسية وإدارة الطاقة بإنترنت الأشياء والهيدروجين الأخضر",
      university: "Misr University for Science and Technology (MUST)",
      department: "Electrical Power & Machines Engineering Department",
      building: "17-Storey Luxury Hospitality Hotel (Cairo, Egypt)",
      submission: "2026-12-17",
      lastUpdated: "2026-12-07",
      statusAsOf: "2026-10-30",
      scheduleReviewed: "2026-10-30",
      loadEstimateDate: "2026-11-17",
      updateProvided: false
    },
    kpiOverride: {
      pct: "",
      done: "",
      late: "",
      days: ""
    },
    tasks: [
      {
        id: "T01",
        name: "Load estimation v1",
        nameAr: "تقدير الأحمال الكهربية",
        phase: "A · Calculations",
        owner: "M01",
        bStart: "2026-10-15",
        bFinish: "2026-11-17",
        uStart: "2026-10-15",
        uFinish: "2026-11-17",
        pct: 100,
        reported: "Done",
        note: "Load Estimation - Hotel.xlsx (17/11/2026) — 833.9 kVA MD achieved"
      },
      {
        id: "T02",
        name: "Lighting design (DIALux evo)",
        nameAr: "تصميم الإنارة وحسابات اللوكس",
        phase: "A · Lighting",
        owner: "M02",
        bStart: "2026-10-20",
        bFinish: "2026-11-15",
        uStart: "2026-10-20",
        uFinish: "2026-11-15",
        pct: 100,
        reported: "Done",
        note: "DIALux evo 3D photometric calculation for lobby, restaurants and guest rooms"
      },
      {
        id: "T03",
        name: "Lighting layouts (AutoCAD)",
        nameAr: "لوحات الإنارة التنفيذية (AutoCAD)",
        phase: "A · Lighting",
        owner: "M02",
        bStart: "2026-11-01",
        bFinish: "2026-11-18",
        uStart: "2026-11-01",
        uFinish: "2026-11-18",
        pct: 100,
        reported: "Done",
        note: "AutoCAD shop drawings: typical guest floors (6–17) and ground floor lobby"
      },
      {
        id: "T04",
        name: "Design concept & codes",
        nameAr: "فكرة التصميم واعتماد الأكواد الهندسية",
        phase: "A · Concept",
        owner: "M03",
        bStart: "2026-10-01",
        bFinish: "2026-11-20",
        uStart: "2026-10-01",
        uFinish: "2026-11-22",
        pct: 85,
        reported: "In progress",
        note: "IEC 60364, Egyptian Code (ECP 203), and NFPA 70 alignment"
      },
      {
        id: "T05",
        name: "Small power layouts",
        nameAr: "مخططات مخارج القوى والبرايز",
        phase: "A · Power",
        owner: "M04",
        bStart: "2026-10-25",
        bFinish: "2026-11-15",
        uStart: "",
        uFinish: "",
        pct: 40,
        reported: "Behind",
        note: "Floor boxes for 2nd floor meeting rooms & guest rooms in progress"
      },
      {
        id: "T06",
        name: "Access control systems",
        nameAr: "أنظمة التحكم في الدخول والأبواب",
        phase: "A · Light current",
        owner: "M06",
        bStart: "2026-11-01",
        bFinish: "2026-11-18",
        uStart: "",
        uFinish: "",
        pct: 35,
        reported: "Behind",
        note: "Card reader zoning and GRMS integration in progress"
      },
      {
        id: "T07",
        name: "CCTV surveillance network",
        nameAr: "شبكة كاميرات المراقبة التلفزيونية",
        phase: "A · Light current",
        owner: "M06",
        bStart: "2026-11-01",
        bFinish: "2026-11-18",
        uStart: "",
        uFinish: "",
        pct: 35,
        reported: "Behind",
        note: "IP cameras coverage mapping across public areas and corridors"
      },
      {
        id: "T08",
        name: "MCC & MDB SLD",
        nameAr: "المخطط أحادي الخط للوحة الرئيسية و MCC",
        phase: "A · SLD & Distribution",
        owner: "M01",
        bStart: "2026-11-05",
        bFinish: "2026-11-12",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Needs final emergency generator sizing verification first"
      },
      {
        id: "T09",
        name: "Electrical riser diagram",
        nameAr: "مخطط الصاعد الكهربائي الرئيسي",
        phase: "A · SLD & Distribution",
        owner: "M01",
        bStart: "2026-11-10",
        bFinish: "2026-11-19",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Dual busway vertical riser system for 16 floors"
      },
      {
        id: "T10",
        name: "Electrical calculations (VD & SC)",
        nameAr: "حسابات هبوط الجهد وتيار القصر",
        phase: "A · Calculations",
        owner: "M05",
        bStart: "2026-11-01",
        bFinish: "2026-11-19",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Voltage drop (<3% branches, <5% total) & 3-phase fault levels"
      },
      {
        id: "T11",
        name: "Cable routing & tray design",
        nameAr: "مسارات حاملات الكابلات",
        phase: "A · Power",
        owner: "M05",
        bStart: "2026-11-05",
        bFinish: "2026-11-19",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Basement corridor & vertical shaft cable management"
      },
      {
        id: "T12",
        name: "Nurse call / GRMS hospitality",
        nameAr: "نظام إدارة الغرف الفندقية (GRMS)",
        phase: "A · Light current",
        owner: "M05",
        bStart: "2026-11-05",
        bFinish: "2026-11-19",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Decision pending: Guest Room Management System vs basic nurse call"
      },
      {
        id: "T13",
        name: "Bill of Quantities (BOQ)",
        nameAr: "جدول حصر الكميات والمقايسة التثمينية",
        phase: "A · BOQ & Quantities",
        owner: "M05",
        bStart: "2026-11-10",
        bFinish: "2026-11-19",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Sequence: should be finalized following material schedule and QTO"
      },
      {
        id: "T14",
        name: "Material schedule & specs",
        nameAr: "المواصفات الفنية وجدول الخامات",
        phase: "A · BOQ & Quantities",
        owner: "M03",
        bStart: "2026-11-12",
        bFinish: "2026-11-26",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Cables, busways, luminaires, panels, and circuit breakers specifications"
      },
      {
        id: "T15",
        name: "Quantity survey (Take-off)",
        nameAr: "حصر الكميات الأولي للمهمات",
        phase: "A · BOQ & Quantities",
        owner: "M04",
        bStart: "2026-11-15",
        bFinish: "2026-12-03",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Conduit meters, wire lengths, sockets, and fixture counts"
      },
      {
        id: "T16",
        name: "Emergency generator sizing",
        nameAr: "تحديد قدرة مولد الديزل الاحتياطي",
        phase: "A · SLD & Distribution",
        owner: "M01",
        bStart: "2026-11-15",
        bFinish: "2026-12-03",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Sized for life safety, fire pumps, emergency elevators and essential bus"
      },
      {
        id: "T17",
        name: "Final QTO & Project Book",
        nameAr: "الحصر النهائي وإعداد كتاب المشروع",
        phase: "A · BOQ & Quantities",
        owner: "M03",
        bStart: "2026-11-25",
        bFinish: "2026-12-10",
        uStart: "",
        uFinish: "",
        pct: null,
        reported: "",
        note: "Compilation of full graduation report, calculations sheets, and drawing album"
      }
    ],
    missingTasks: [
      "Transformer sizing & loss calculation verification",
      "Main Distribution Board (MDB) bus-tie coupler logic",
      "Automatic Power Factor Correction (APFC) bank sizing (Target PF = 0.95)",
      "Automatic Transfer Switch (ATS) 4-pole contactor interlocking",
      "Central Battery Emergency Lighting System (CBES)",
      "Project B MATLAB/Simulink & HOMER Pro simulation runs",
      "Project B ESP32 IoT bench hardware prototype validation"
    ],
    team: [
      { id: "M01", name: "Ahmed Elkhateeb", role: "Team Coordinator · Electrical design: Basement & Ground floor", photo: "" },
      { id: "M02", name: "Omar Adel", role: "Electrical design: 1st & 2nd floors", photo: "" },
      { id: "M03", name: "Ibrahim Shoman", role: "Electrical design: 3rd floor & Technical floor", photo: "" },
      { id: "M04", name: "Mary Morgos", role: "Electrical design: 5th floor & Typical floors", photo: "" },
      { id: "M05", name: "Basma Ahmed", role: "Electrical design: Roof, HVAC plant & PV", photo: "" },
      { id: "M06", name: "Ahmed Eltobgy", role: "Electrical design: Hydrogen yard & IoT EMS", photo: "" }
    ],
    deliverables: [
      { category: "Lighting", name: "DIALux evo 3D Lighting Simulation", task: "T02", status: "Done", note: "Lobby, corridors, guest rooms & façade" },
      { category: "Lighting", name: "AutoCAD Lighting Layouts & Schedules", task: "T03", status: "Done", note: "Approved drawing album" },
      { category: "Power", name: "Small Power & Floor Boxes Layouts", task: "T05", status: "Behind", note: "Meeting rooms, suites and reception" },
      { category: "Power", name: "Cable Tray & Riser Routing Details", task: "T11", status: "No update", note: "Basement and electrical shafts" },
      { category: "Light current", name: "CCTV Surveillance Layout", task: "T07", status: "Behind", note: "Full perimeter and lobby coverage" },
      { category: "Light current", name: "Access Control & GRMS Automation", task: "T06", status: "Behind", note: "RFID key-card energy saver control" },
      { category: "Light current", name: "Hospitality Management / Nurse Call", task: "T12", status: "Open decision", note: "Decision D3 pending supervisor review" },
      { category: "SLD", name: "MDB & MCC Single Line Diagram", task: "T08", status: "No update", note: "380V/220V 3-phase motorized breakers" },
      { category: "SLD", name: "17-Storey Electrical Riser Diagram", task: "T09", status: "No update", note: "Dual rising mains busway configuration" },
      { category: "SLD", name: "Main Substation & Trafo Single Line", task: "", status: "Missing from schedule", note: "MV switchgear & transformer incomers" },
      { category: "Cable sizing", name: "Voltage Drop & Thermal Cable Sizing", task: "T10", status: "No update", note: "Compliant with IEC 60364-5-52" },
      { category: "Short circuit", name: "Fault Current Study (ETAP / Ecodial)", task: "", status: "Not in data", note: "Short-circuit breaking capacities (Icu/Ics)" },
      { category: "Earthing", name: "Earthing & Lightning Protection (LPS)", task: "", status: "Not in data", note: "Faraday cage and mesh ground network" },
      { category: "Sources", name: "Dual Transformer Sizing & Losses", task: "", status: "Missing from schedule", note: "2 × 800 kVA 11/0.4 kV dry-type cast resin" },
      { category: "Sources", name: "Emergency Standby Diesel Generator", task: "T16", status: "No update", note: "Preliminary estimate 630 kVA" },
      { category: "BOQ", name: "Priced Bill of Quantities (BOQ)", task: "T13", status: "No update", note: "Final tender package & cost estimate" }
    ],
    loadKpis: {
      md: 833.9,
      designMd: 1000.6,
      trafo: "2 × 800",
      trafoKva: 800,
      trafoCount: 2,
      gen: 630,
      rooms: 117,
      codeCheck: 1620,
      expansion: 20
    },
    // Per-floor lighting and small power, exactly as the load sheet's "over all method"
    // summary (LOAD ESTIMATION.xlsx > sheet LOAD ESTIMATION). Areas and VA/m2 are the sheet's own.
    loads: [
      { floor: "Basement", area: 1356.7, vaLight: 7, vaSp: 8, kva: 20.35 },
      { floor: "Ground", area: 1461.5, vaLight: 12, vaSp: 17, kva: 42.38 },
      { floor: "2nd", area: 1433.9, vaLight: 14, vaSp: 23, kva: 53.05 },
      { floor: "3rd (pool)", area: 1310, vaLight: 8, vaSp: 10, kva: 23.58 },
      { floor: "5th", area: 373.7, vaLight: 10, vaSp: 41, kva: 19.06 },
      { floor: "Typical 6-17 (12 floors)", area: 376, vaLight: 10, vaSp: 40, kva: 225.6 },
      { floor: "Technical", area: 397.3, vaLight: 8, vaSp: 10, kva: 7.15 },
      { floor: "Roof", area: 518, vaLight: 2, vaSp: 1, kva: 1.55 }
    ],
    // The sheet's "other loads" block: everything that is not lighting and small power.
    otherLoads: [
      { type: "HVAC", kva: 466, df: 0.9, demand: 419.4 },
      { type: "Elevators (4)", kva: 28, df: 0.8, demand: 22.4 },
      { type: "Pumps", kva: 26, df: 0.8, demand: 20.8 },
      { type: "EWH (117 rooms x 1.5 kW)", kva: 176, df: 0.2, demand: 35.2 },
      { type: "Kitchen equipment", kva: 151, df: 0.5, demand: 75.5 },
      { type: "Laundry", kva: 67, df: 0.5, demand: 33.5 },
      { type: "Cold rooms", kva: 21, df: 0.6, demand: 12.6 },
      { type: "Fans", kva: 48, df: 0.7, demand: 33.6 },
      { type: "Facade lighting", kva: 11, df: 1, demand: 11 },
      { type: "UPS (light current)", kva: 22, df: 0.8, demand: 17.6 }
    ],
    // The sheet's own roll-up, so no page has to recompute it differently.
    loadSheet: {
      lspKva: 392.73, lspDf: 0.6, lspDemand: 235.64,
      otherKva: 1016, otherDemand: 681.6,
      connectedKva: 1408.73, demandKva: 917.24,
      diversity: 1.1, md: 833.9, designMd: 1000.6
    },
    loadAssumptions: [
      "HVAC Central Plant: 22 m²/TR, specific power 1.2 kW/TR",
      "Commercial Kitchen & Laundry equipment diversity",
      "Electric water heaters: 1.5 kW x 117 rooms = 176 kVA connected at demand factor 0.2 - the sheet's EWH line, not part of the lighting and small power rows",
      "Main Electric Fire Pump: 45 kW (NFPA 20 standard)",
      "Basement smoke extraction & pressurization ventilation fans",
      "LED Architectural Façade lighting & landscape illumination",
      "Centralized Double-Conversion Online UPS for IT servers and CCTV",
      "3rd-floor gross recreation and swimming pool health club area",
      "Passenger & service elevators: Regenerative traction drive 11 kW / 1000 kg"
    ],
    building: [
      { level: "Basement", use: "Commercial laundry, bulk cold stores, workshops, main electrical substation, staff garage" },
      { level: "Ground", use: "Main grand lobby, 24/7 reception, luxury restaurant, café lounge, administrative offices" },
      { level: "1st", use: "Restaurants & Lounges: dining halls and lounges, dimmable scene lighting (DALI)" },
      { level: "2nd", use: "Business executive center, flexible conference halls, VIP meeting rooms, central commercial kitchen" },
      { level: "3rd", use: "Health club, fitness gymnasium, heated indoor pool + children's pool, sky bar, changing suites" },
      { level: "5th", use: "Specialized guest suites including universally accessible hospitality rooms" },
      { level: "6–17", use: "Typical guest floors (12 floors), 9 premium guest rooms per floor (~108 total rooms)" },
      { level: "Technical", use: "Central mechanical HVAC air handling plant, booster pumps station, water treatment systems" },
      { level: "Roof", use: "Solar PV generation array, green hydrogen production skid, lift machine rooms, cooling towers" }
    ],
    narrative: {
      summary: "This graduation project delivers a comprehensive, code-compliant electrical engineering design for a 17-storey luxury hotel in Egypt, integrated with a sustainable clean-energy microgrid. Project A encompasses full conventional low-voltage electrical engineering complying with IEC 60364 and Egyptian Code standards: load estimation, interior and emergency lighting (DIALux Evo), small power distribution, cable sizing, voltage drop and short-circuit verification, main distribution boards (MDB/MCC), and electrical risers. Project B introduces an advanced sustainable clean-energy microgrid combining a 145 kWp rooftop bifacial solar PV system with green hydrogen production via a 50 kW PEM electrolyzer, pressurized 20 kg hydrogen buffer storage, and a 30 kW PEM fuel cell for peak shaving and nighttime dispatch, coordinated through an IoT-based Energy Management System (EMS) driven by an ESP32 hardware prototype.",
      objectives: "1. Develop a fully compliant, code-verified electrical design for a 17-storey luxury hospitality building minimizing energy consumption and cable losses.\n2. Engineer an innovative rooftop Solar-to-Hydrogen microgrid that stores excess daytime solar energy as green hydrogen instead of degradation-prone chemical batteries.\n3. Implement an intelligent IoT Energy Management System with real-time sensor acquisition, priority dispatch algorithms, and safety interlocks for hydrogen leak prevention.\n4. Deliver ready-for-tender engineering packages: AutoCAD layouts, Single Line Diagrams, DIALux photometric reports, and comprehensive Bill of Quantities (BOQ).",
      scopeA: "Full conventional electrical design for the 17-storey hotel (Basement, Ground, 2nd Business Center, 3rd Health Club & Pool, 5th Guest Rooms, 6-17 Typical Guest Floors, Technical, Roof). Covers: load estimation (833.9 kVA MD, 1000.6 kVA design MD from load sheet E-CALC-001), dual 11/0.4 kV 800 kVA cast resin transformers, 630 kVA backup diesel generator, motorized ACB distribution, lighting layout and DIALux calculation, small power and clean UPS networks, motor control centers (MCC), and extra-low voltage (ELV) CCTV and access control. Cable sizing and voltage drop, the short-circuit study, earthing and the riser diagrams are scheduled work, not finished work: the deliverables table on the Project A page is the one status source.",
      scopeB: "Green Hydrogen & IoT Energy Management System: Design of a 145 kWp rooftop PV array, 50 kW Proton Exchange Membrane (PEM) electrolyzer producing up to 1 kg/h H₂ at 30 bar, 20 kg Type IV composite hydrogen storage buffer, and 30 kW PEM fuel cell connected to the hotel essential bus. Development of MATLAB/Simulink and HOMER Pro dispatch models, paired with an ESP32 IoT hardware bench prototype equipped with current/voltage sensors, digital relays, MQ-8 hydrogen gas detectors, and automated solenoid safety trips.",
      methodology: "Follows a structured engineering execution methodology across 4 phases: (1) Data collection, architectural MEP coordination, and load survey; (2) Photometric DIALux Evo simulations, AutoCAD drafting, and ETAP/Ecodial electrical network calculations; (3) Hybrid microgrid sizing, thermodynamic hydrogen balancing, and HOMER Pro techno-economic optimization; (4) Embedded ESP32 IoT firmware development, hardware prototyping, and final tender-grade BOQ and documentation."
    },
    brief: {
      scopeA: "Full electrical design for the 17-storey hotel plus shop drawings: power distribution, DIALux photometric calculations, small power layouts, ELV CCTV/Access control, cable sizing, MDB/MCC SLD, riser diagrams, and tender BOQ.",
      scopeB: "145 kWp rooftop Solar PV feeds a 50 kW PEM electrolyzer producing green hydrogen stored at 30 bar in a 20 kg tank. A 30 kW fuel cell regenerates electricity during peak tariff and nighttime hours. Controlled via an IoT Energy Management System (EMS) with an ESP32 microcontroller prototype."
    },
    raci: [
      { activity: "Load Estimation & Sizing", R: "M01", A: "M01", C: "M05", I: "All" },
      { activity: "Lighting Simulation (DIALux Evo)", R: "M02", A: "M02", C: "M03", I: "M04" },
      { activity: "CAD Layouts & Shop Drawings", R: "M02/M04", A: "M01", C: "M03", I: "All" },
      { activity: "MDB, MCC & SLD Engineering", R: "M01", A: "M01", C: "M05", I: "All" },
      { activity: "Voltage Drop & Cable Sizing", R: "M05", A: "M01", C: "M04", I: "All" },
      { activity: "Light Current (CCTV / Access)", R: "M06", A: "M06", C: "M04", I: "M01" },
      { activity: "Project B PV & Green Hydrogen", R: "M01/M06", A: "M01", C: "M03", I: "All" },
      { activity: "IoT Firmware & Prototype (ESP32)", R: "M06", A: "M06", C: "M01", I: "All" },
      { activity: "BOQ & Tender Specifications", R: "M03/M04", A: "M01", C: "M05", I: "All" }
    ],
    risks: [
      { id: "R01", title: "Small power and light current drawing completion timeline", L: 4, I: 4, category: "Schedule", owner: "M04/M06", mitigation: "Prioritize typical floors first and reuse modular CAD blocks across repetitive room layouts", draft: false },
      { id: "R02", title: "BOQ sequencing dependent on final cable schedules and QTO", L: 4, I: 3, category: "Schedule", owner: "M03/M05", mitigation: "Advance cable sizing calculations (T10) before freezing the material quantities", draft: false },
      { id: "R03", title: "Generator sizing coordination with life safety loads and motor starting", L: 3, I: 4, category: "Technical", owner: "M01", mitigation: "Account for elevator regenerative drives and fire pump across-the-line starting kVA surge", draft: false },
      { id: "R04", title: "Inclusion of APFC power factor correction and ATS interlocking", L: 3, I: 3, category: "Scope", owner: "M01", mitigation: "Add dedicated capacitor bank sizing calculation (250 kVAR) and 4-pole mechanical interlocks", draft: false },
      { id: "R05", title: "Workload concentration on calculations specialist (M05)", L: 3, I: 3, category: "Workload", owner: "Ahmed (M01)", mitigation: "Rebalance cable routing drafting to M04 to allow M05 to focus on voltage drop and short circuit", draft: false },
      { id: "R06", title: "Rooftop area constraints between HVAC plant and Solar PV array", L: 4, I: 3, category: "Technical", owner: "M01/M06", mitigation: "Utilize high-efficiency bifacial solar modules and elevate PV canopy above chillers", draft: false },
      { id: "R07", title: "HVAC and kitchen equipment load assumptions validation", L: 3, I: 4, category: "Technical", owner: "M01", mitigation: "Benchmark with certified hospitality chiller schedules (1.2 kW/TR) and standard commercial diversity", draft: false },
      { id: "R08", title: "Swimming pool wet area electrical safety (IEC 60364-7-702)", L: 2, I: 4, category: "Safety", owner: "M05", mitigation: "Strict Zone 0/1/2 separation, SELV 12V underwater fixtures, and supplementary bonding to pool rebar", draft: false },
      { id: "R09", title: "Hydrogen leak detection and safety containment in prototype", L: 2, I: 5, category: "Safety", owner: "M06", mitigation: "MQ-8 calibrated hydrogen sensor with automated relay trip of normally-closed solenoid valve and exhaust fan", draft: false }
    ],
    decisions: [
      { id: "D1", q: "Project B scope execution timeline: This semester vs. final defense?", qAr: "توقيت تسليم مشروع B (الهيدروجين ونظام EMS): هل يتم إدراجه في مناقشة هذا الترم أم في المناقشة النهائية؟", options: "Include simulation and preliminary prototype this semester / Defer hardware to second semester", status: "Closed", answer: "Include full MATLAB/Simulink simulations and bench ESP32 IoT demo in the current semester defense." },
      { id: "D2", q: "Which hotel electrical loads will be served by Project B microgrid?", qAr: "ما هي الأحمال الكهربية التي يغذيها نظام الطاقة الشمسية والهيدروجين الأخضر؟", options: "Common area lighting bus (Essential Bus) / Dedicated Clean Energy demonstration circuit", status: "Closed", answer: "Dedicated Essential Bus powering the ground floor lobby lighting, life-safety control center, and IoT management system." },
      { id: "D3", q: "Guest room electrical control: Conventional nurse call vs. Smart GRMS?", qAr: "التحكم الكهربي في غرف النزلاء: نظام استدعاء تمريض عادي أم نظام إدارة الغرف الفندقية الذكي (GRMS)؟", options: "Hospitality Guest Room Management System (GRMS) / Conventional Nurse Call", status: "Closed", answer: "Hospitality GRMS integrated with key-card energy saver switches, motorized curtains, and occupancy sensors to achieve 25% room energy savings." }
    ],
    emsParams: {
      elzRated: 50,
      elzMin: 5,
      fcRated: 30,
      fcMin: 3,
      tankKg: 20,
      eElz: 52,
      eFc: 17,
      lohMax: 95,
      lohMin: 20,
      loh0: 65
    },
    emsSample: [
      { hour: 0, pv: 0, load: 38, elz: 0.0, fc: 30, grid: 8, export: 0.0, loh: 56.2 },
      { hour: 1, pv: 0, load: 35, elz: 0.0, fc: 30, grid: 5, export: 0.0, loh: 47.4 },
      { hour: 2, pv: 0, load: 33, elz: 0.0, fc: 30, grid: 3, export: 0.0, loh: 38.5 },
      { hour: 3, pv: 0, load: 32, elz: 0.0, fc: 30, grid: 2, export: 0.0, loh: 29.7 },
      { hour: 4, pv: 0, load: 33, elz: 0.0, fc: 30, grid: 3, export: 0.0, loh: 20.9 },
      { hour: 5, pv: 2, load: 37, elz: 0.0, fc: 3.0, grid: 32.0, export: 0.0, loh: 20.0 },
      { hour: 6, pv: 12, load: 46, elz: 0.0, fc: 0.0, grid: 34.0, export: 0.0, loh: 20.0 },
      { hour: 7, pv: 30, load: 58, elz: 0.0, fc: 0.0, grid: 28.0, export: 0.0, loh: 20.0 },
      { hour: 8, pv: 52, load: 64, elz: 0.0, fc: 0.0, grid: 12.0, export: 0.0, loh: 20.0 },
      { hour: 9, pv: 72, load: 62, elz: 10, fc: 0.0, grid: 0.0, export: 0, loh: 21.0 },
      { hour: 10, pv: 90, load: 60, elz: 30, fc: 0.0, grid: 0.0, export: 0, loh: 23.8 },
      { hour: 11, pv: 104, load: 62, elz: 42, fc: 0.0, grid: 0.0, export: 0, loh: 27.9 },
      { hour: 12, pv: 110, load: 66, elz: 44, fc: 0.0, grid: 0.0, export: 0, loh: 32.1 },
      { hour: 13, pv: 106, load: 64, elz: 42, fc: 0.0, grid: 0.0, export: 0, loh: 36.2 },
      { hour: 14, pv: 94, load: 62, elz: 32, fc: 0.0, grid: 0.0, export: 0, loh: 39.2 },
      { hour: 15, pv: 76, load: 63, elz: 13, fc: 0.0, grid: 0.0, export: 0, loh: 40.5 },
      { hour: 16, pv: 54, load: 68, elz: 0.0, fc: 14, grid: 0, export: 0.0, loh: 36.4 },
      { hour: 17, pv: 30, load: 78, elz: 0.0, fc: 30, grid: 18, export: 0.0, loh: 27.5 },
      { hour: 18, pv: 10, load: 88, elz: 0.0, fc: 25.6, grid: 52.4, export: 0.0, loh: 20.0 },
      { hour: 19, pv: 1, load: 92, elz: 0.0, fc: 0.0, grid: 91.0, export: 0.0, loh: 20.0 },
      { hour: 20, pv: 0, load: 86, elz: 0.0, fc: 0.0, grid: 86.0, export: 0.0, loh: 20.0 },
      { hour: 21, pv: 0, load: 72, elz: 0.0, fc: 0.0, grid: 72.0, export: 0.0, loh: 20.0 },
      { hour: 22, pv: 0, load: 56, elz: 0.0, fc: 0.0, grid: 56.0, export: 0.0, loh: 20.0 },
      { hour: 23, pv: 0, load: 44, elz: 0.0, fc: 0.0, grid: 44.0, export: 0.0, loh: 20.0 }
    ],
    emsPriority: [
      "Safety First Interlock: Any hydrogen leak (>10% LEL), over-pressure (>30 bar), or over-temp immediately trips the hydrogen solenoid valve and starts emergency explosion-proof ventilation",
      "Solar Self-Consumption: 145 kWp rooftop PV array directly supplies the building essential AC bus via high-efficiency inverters",
      "Green Hydrogen Production: PV surplus power powers the 50 kW PEM electrolyzer to generate clean hydrogen gas stored in the 20 kg composite tank (Stops when LOH reaches 95%)",
      "Peak Shaving & Deficit Coverage: When solar irradiance drops or demand surges, the 30 kW PEM fuel cell consumes stored hydrogen to supply power (Maintains minimum 20% LOH buffer)",
      "Main Grid & Dual Transformers: The 11/0.4 kV transformers provide seamless base supply for heavy hotel chillers and auxiliary loads",
      "Net Metering / Grid Export: Any unstorable clean energy surplus can be exported to the utility grid under the national net-metering framework"
    ],
    images: {
      logo: { src: "", caption: "Misr University / Project Logo" },
      hero: { src: "", caption: "17-Storey Hotel 3D Architectural Model" },
      g1: { src: "", caption: "Building 3D Render" },
      g2: { src: "", caption: "DIALux Evo 3D Lighting Simulation" },
      g3: { src: "", caption: "AutoCAD Electrical Single Line Diagram" },
      g4: { src: "", caption: "AutoCAD Power Distribution Layout" },
      g5: { src: "", caption: "Rooftop Solar PV Array Schematic" },
      g6: { src: "", caption: "Green Hydrogen PEM Electrolyzer Skid" },
      g7: { src: "", caption: "ESP32 IoT Energy Management Benchmark" },
      g8: { src: "", caption: "Graduation Project Engineering Team" }
    },
    // Dedicated Engineering Blueprints Hub (البلانات واللوحات الهندسية)
    plans: [
      {
        id: "PL01",
        title: "DIALux Evo 3D Photometric Lighting Simulation — Hotel Main Lobby & Reception",
        titleAr: "محاكاة الإنارة ثلاثية الأبعاد (DIALux Evo) — البهو الرئيسي والاستقبال",
        floor: "Ground",
        category: "Lighting",
        drawingNo: "E-LT-101",
        rev: "Rev 02",
        author: "Kareem Tarek (M02)",
        date: "2026-11-15",
        status: "Approved",
        src: "",
        svgType: "dialux_lobby",
        notes: "Target illuminance achieved: 312 Lux average (Standard: 300 Lux), uniformity U0 = 0.54, UGR < 19. Warm white 3000K decorative chandeliers paired with high-CRI accent downlights."
      },
      {
        id: "PL02",
        title: "AutoCAD Lighting Layout & Luminaire Schedule — Typical Guest Floors (6–17)",
        titleAr: "مخطط الإنارة وجدول الكشافات — الأدوار المتكررة للنزلاء (6–17)",
        floor: "Typical 6–17",
        category: "Lighting",
        drawingNo: "E-LT-601",
        rev: "Rev 01",
        author: "Kareem Tarek (M02)",
        date: "2026-11-18",
        status: "Approved",
        src: "",
        svgType: "lighting_typical",
        notes: "Complete layout for 9 guest rooms per floor plus central corridor. Features integrated 3-hour battery emergency escape luminaires and GRMS master key-card shutoff logic."
      },
      {
        id: "PL03",
        title: "Small Power & Floor Pop-Up Box Layout — 2nd Floor Business & Meeting Center",
        titleAr: "مخطط مخارج القوى والبرايز الأرضية — الدور الثاني: قاعات المؤتمرات والاجتماعات",
        floor: "2nd",
        category: "Power",
        drawingNo: "E-PW-201",
        rev: "Rev 01",
        author: "Youssef Ibrahim (M04)",
        date: "2026-11-20",
        status: "In Review",
        src: "",
        svgType: "small_power",
        notes: "Recessed flush pop-up floor boxes with 2× 16A Schuko outlets, 2× RJ45 Cat6A network ports, and HDMI pass-through. Dedicated online UPS clean circuits for conference multimedia."
      },
      {
        id: "PL04",
        title: "Main Distribution Board (MDB) & MCC Single Line Diagram (SLD 380V/220V)",
        titleAr: "المخطط أحادي الخط للوحة التوزيع الرئيسية ومركز التحكم في المحركات (MCC)",
        floor: "Basement",
        category: "SLD & Distribution",
        drawingNo: "E-SLD-001",
        rev: "Draft A",
        author: "Ahmed Mohamed (M01)",
        date: "2026-11-22",
        status: "Draft",
        src: "",
        svgType: "mcc_sld",
        notes: "380V/220V 3-phase 4-wire main distribution. Features 2000A motorized Air Circuit Breakers (ACB), dual bus-tie coupler, automated load shedding stages, and sub-metering transducers."
      },
      {
        id: "PL05",
        title: "Electrical Riser Diagram & Sandwich Busway System (17-Storey Hotel)",
        titleAr: "مخطط الصاعد الكهربائي العام ونظام مجاري التغذية المدمجة (Busway)",
        floor: "Technical",
        category: "SLD & Distribution",
        drawingNo: "E-RSR-001",
        rev: "Draft B",
        author: "Ahmed Mohamed (M01)",
        date: "2026-11-21",
        status: "Draft",
        src: "",
        svgType: "riser_diagram",
        notes: "Dual vertical sandwich busway: Normal Supply (1250A) and Emergency Supply (800A) with tap-off units at each floor electrical room. Dedicated risers for HVAC chillers and Project B bus."
      },
      {
        id: "PL06",
        title: "Extra Low Voltage Layout: CCTV, Access Control & Public Address — Ground Floor",
        titleAr: "مخطط التيار الخفيف: المراقبة والتحكم في الدخول والنداء الصوتي — الدور الأرضي",
        floor: "Ground",
        category: "Light Current",
        drawingNo: "E-LC-101",
        rev: "Rev 01",
        author: "Omar Adel (M06)",
        date: "2026-11-19",
        status: "In Review",
        src: "",
        svgType: "cctv_access",
        notes: "4K dome IP security camera coverage for public entrances and lobby. Magnetic lock access control for staff corridors, luggage storage, and server rooms with BMS integration."
      },
      {
        id: "PL07",
        title: "Rooftop Solar PV Array & Green Hydrogen Energy Center (Project B System)",
        titleAr: "مخطط مصفوفة الخلايا الشمسية ومركز الهيدروجين الأخضر بالسطح (مشروع ب)",
        floor: "Roof",
        category: "Solar PV & EMS",
        drawingNo: "E-PV-901",
        rev: "Rev 01",
        author: "Omar Adel / Ahmed M. (M01/M06)",
        date: "2026-11-23",
        status: "Approved",
        src: "",
        svgType: "pv_h2_roof",
        notes: "145 kWp bifacial monocrystalline solar PV layout. ATEX-certified zoning for 50 kW PEM electrolyzer, 20 kg composite H₂ buffer storage (30 bar), and 30 kW PEM fuel cell with leak sensors."
      },
      {
        id: "PL08",
        title: "Swimming Pool Equipotential Bonding & Zoning Layout (IEC 60364-7-702)",
        titleAr: "مخطط الربط متساوي الجهد وحماية مناطق حمام السباحة — الدور الثالث",
        floor: "3rd (pool)",
        category: "Power",
        drawingNo: "E-PW-302",
        rev: "Rev 01",
        author: "Mahmoud Hassan (M05)",
        date: "2026-11-20",
        status: "Approved",
        src: "",
        svgType: "pool_bonding",
        notes: "Strict adherence to IEC 60364-7-702: Designation of Zones 0, 1, and 2. 12V AC SELV for underwater fixtures, supplementary equipotential bonding for all metallic handrails and pump rebar."
      },
      {
        id: "PL09",
        title: "Main Cable Tray Routing & Cable Schedule — Basement Technical Corridor",
        titleAr: "مسارات حاملات الكابلات الرئيسية وجدول الكابلات — ممرات الخدمات بالقبو",
        floor: "Basement",
        category: "Cable Routing",
        drawingNo: "E-TR-002",
        rev: "Rev 01",
        author: "Mahmoud Hassan (M05)",
        date: "2026-11-22",
        status: "Draft",
        src: "",
        svgType: "cable_tray",
        notes: "Multi-tier heavy duty perforated cable tray layout separating LV power cables (XLPE/Cu) from ELV Cat6A structured cabling with minimum 300mm clearance to prevent electromagnetic interference."
      }
    ]
  };

  const STORAGE_KEY = 'sgb_graduation_app_v2';

  // ===== Cloud sync (Cloudflare Worker + KV) =====
  // Change this if your API worker has a different address.
  const CLOUD_API_URL = 'https://sgb-api.ahmedelkhateeb781.workers.dev/state';
  const CLOUD_VER_KEY = 'sgb_cloud_version';
  const CLOUD_DIRTY_KEY = 'sgb_cloud_dirty';
  const CLOUD_PW_KEY = 'sgb_edit_password';
  const CLOUD_MAX_BYTES = 24 * 1024 * 1024;

  // Shrinks big photos before they are stored, so the shared data stays small.
  function readImageCompressed(file, done, maxDim = 1600, quality = 0.82) {
    const fallback = () => {
      const r = new FileReader();
      r.onload = () => done(r.result);
      r.readAsDataURL(file);
    };
    if (!file || !/^image\/(jpeg|png|webp|bmp)$/i.test(file.type) || file.size < 250 * 1024) {
      fallback();
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        done(c.toDataURL('image/jpeg', quality));
      } catch (e) {
        URL.revokeObjectURL(url);
        fallback();
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); fallback(); };
    img.src = url;
  }
  const DAY_MS = 86400000;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function parseDate(str) {
    if (!str) return null;
    return new Date(str + 'T00:00:00');
  }

  function formatDate(str) {
    if (!str) return '';
    const parts = str.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return str;
  }

  function getToday() {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }

  class DataStore {
    constructor() {
      this.state = null;
      this.listeners = [];
      this.fileHandle = null;
      this.backendUrl = localStorage.getItem('sgb_backend_url') || '';
      this.hadLocalData = !!localStorage.getItem(STORAGE_KEY);
      this.cloudVersion = Number(localStorage.getItem(CLOUD_VER_KEY) || 0);
      this.cloudUpdatedAt = null; // updatedAt of the shared online record, shown as 'Content updated'
      this.cloudDirty = localStorage.getItem(CLOUD_DIRTY_KEY) === '1';
      this.cloudPushTimer = null;
      this.cloudPushing = false;
      this.init();
      this.initCloudSync();
    }

    // ---------------------------------------------------------------------
    // Cloud sync: one shared copy online, every device reads it.
    // ---------------------------------------------------------------------
    initCloudSync() {
      if (!CLOUD_API_URL || !window.fetch) return;
      const start = () => {
        // A page load always reads the shared record. Local data is never
        // uploaded on load, so a browser holding an old copy can no longer
        // overwrite the team's data. Only an explicit edit (save) uploads.
        this.pullCloud(true);
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(start, 50));
      } else {
        setTimeout(start, 50);
      }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') this.pullCloud();
      });
      window.addEventListener('online', () => {
        if (this.cloudDirty) this.pushCloud(); else this.pullCloud();
      });
      setInterval(() => {
        if (document.visibilityState === 'visible') this.pullCloud();
      }, 30000);
    }

    isUserBusy() {
      const a = document.activeElement;
      if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
      if (document.querySelector('.modal.active, .modal-overlay.active, [id$="-modal"].active')) return true;
      return false;
    }

    async pullCloud(isFirst = false) {
      if (this.cloudPushing) return;
      if (this.cloudDirty && !isFirst) return;
      if (!isFirst && this.isUserBusy()) return;
      try {
        const res = await fetch(CLOUD_API_URL, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (this.cloudPushing || (this.cloudDirty && !isFirst)) return;

        if (!data.state) {
          // Nothing online yet: keep the local baseline, but never upload on load.
          this.clearCloudDirty();
          this.notifySyncStatus('synced');
          return;
        }

        const prevUpdatedAt = this.cloudUpdatedAt;
        this.cloudUpdatedAt = data.updatedAt || this.cloudUpdatedAt || null;
        if (Number(data.version) !== this.cloudVersion) {
          this.state = this.mergeWithBaseline(data.state);
          this.cloudVersion = Number(data.version);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
            localStorage.setItem(CLOUD_VER_KEY, String(this.cloudVersion));
          } catch (e) { /* local cache is optional */ }
          this.notify({ type: 'import' });
          if (!isFirst && window.SGBApp && window.SGBApp.showToast) {
            window.SGBApp.showToast('تم تحميل آخر تعديلات من الأونلاين');
          }
        } else if (this.cloudUpdatedAt && this.cloudUpdatedAt !== prevUpdatedAt) {
          this.refreshUpdatedStamp();
        }
        if (isFirst) this.clearCloudDirty();
        this.notifySyncStatus('synced');
      } catch (err) {
        console.warn('Cloud pull failed:', err);
        this.notifySyncStatus('offline');
      }
    }

    refreshUpdatedStamp() {
      const b = document.querySelector('.ph .stamp b');
      if (b && this.cloudUpdatedAt && window.SGB_UTILS) b.textContent = window.SGB_UTILS.formatDate(String(this.cloudUpdatedAt).slice(0, 10));
    }

    clearCloudDirty() {
      this.cloudDirty = false;
      try { localStorage.removeItem(CLOUD_DIRTY_KEY); } catch (e) { /* ignore */ }
    }

    markCloudDirty() {
      this.cloudDirty = true;
      try { localStorage.setItem(CLOUD_DIRTY_KEY, '1'); } catch (e) { /* ignore */ }
    }

    scheduleCloudPush() {
      if (!CLOUD_API_URL) return;
      this.markCloudDirty();
      this.notifySyncStatus('saving');
      clearTimeout(this.cloudPushTimer);
      this.cloudPushTimer = setTimeout(() => this.pushCloud(), 1200);
    }

    getEditPassword(forceAsk = false) {
      let pw = forceAsk ? '' : (localStorage.getItem(CLOUD_PW_KEY) || '');
      if (!pw) {
        pw = window.prompt('اكتب باسورد التعديل عشان التعديل يتحفظ أونلاين لكل الأجهزة:\nEnter the team edit password to save online:') || '';
        pw = pw.trim();
        if (pw) localStorage.setItem(CLOUD_PW_KEY, pw);
      }
      return pw;
    }

    async pushCloud(forceAsk = false) {
      if (!CLOUD_API_URL || this.cloudPushing) return;
      const pw = this.getEditPassword(forceAsk);
      if (!pw) {
        this.notifySyncStatus('local');
        return;
      }
      const body = JSON.stringify({ state: this.state });
      if (body.length > CLOUD_MAX_BYTES) {
        this.notifySyncStatus('error');
        if (window.SGBApp) window.SGBApp.showToast('البيانات كبيرة جدًا (صور كتير). صغّر الصور وجرب تاني', 'red');
        return;
      }
      this.cloudPushing = true;
      this.notifySyncStatus('saving');
      try {
        const res = await fetch(CLOUD_API_URL, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'X-Edit-Password': pw },
          body
        });
        if (res.status === 401) {
          localStorage.removeItem(CLOUD_PW_KEY);
          this.cloudPushing = false;
          this.notifySyncStatus('local');
          if (window.SGBApp) window.SGBApp.showToast('الباسورد غلط، التعديل محفوظ على الجهاز ده بس', 'red');
          const again = window.confirm('الباسورد غلط. تحب تكتبه تاني؟\nWrong password. Try again?');
          if (again) this.pushCloud(true);
          return;
        }
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        this.cloudVersion = Number(data.version);
        if (data.updatedAt) { this.cloudUpdatedAt = data.updatedAt; this.refreshUpdatedStamp(); }
        this.cloudDirty = false;
        localStorage.setItem(CLOUD_VER_KEY, String(this.cloudVersion));
        localStorage.removeItem(CLOUD_DIRTY_KEY);
        this.notifySyncStatus('synced');
      } catch (err) {
        console.warn('Cloud push failed:', err);
        this.notifySyncStatus('offline');
      } finally {
        this.cloudPushing = false;
      }
    }

    // Lets the team log out the saved password on a shared device.
    forgetEditPassword() {
      localStorage.removeItem(CLOUD_PW_KEY);
    }

    init() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          this.state = this.mergeWithBaseline(parsed);
        } else {
          this.state = clone(BASE_PROJECT_DATA);
        }
      } catch (err) {
        console.warn('Initializing default baseline state:', err);
        this.state = clone(BASE_PROJECT_DATA);
      }
    }

    mergeWithBaseline(data) {
      const merged = clone(BASE_PROJECT_DATA);
      if (!data) return merged;

      // Intelligent merge: only override baseline with non-empty user edits
      if (data.meta) {
        Object.keys(data.meta).forEach(k => {
          if (data.meta[k] !== undefined && data.meta[k] !== null && data.meta[k] !== '') {
            merged.meta[k] = data.meta[k];
          }
        });
      }
      if (data.kpiOverride) Object.assign(merged.kpiOverride, data.kpiOverride);
      if (data.loadKpis) Object.assign(merged.loadKpis, data.loadKpis);

      if (data.narrative) {
        Object.keys(merged.narrative).forEach(k => {
          if (data.narrative[k] && data.narrative[k].trim() !== '') {
            merged.narrative[k] = data.narrative[k];
          }
        });
      }

      if (data.brief) Object.assign(merged.brief, data.brief);
      if (data.emsParams) Object.assign(merged.emsParams, data.emsParams);
      if (data.images) Object.assign(merged.images, data.images);

      // Tasks: preserve user modifications or use enhanced baseline
      if (Array.isArray(data.tasks) && data.tasks.length) {
        merged.tasks = data.tasks;
      }
      if (Array.isArray(data.team) && data.team.length) {
        data.team.forEach((m, idx) => {
          if (merged.team[idx]) {
            if (m.name) merged.team[idx].name = m.name;
            if (m.role) merged.team[idx].role = m.role;
            if (m.photo) merged.team[idx].photo = m.photo;
          }
        });
      }
      if (Array.isArray(data.deliverables) && data.deliverables.length) {
        merged.deliverables = data.deliverables;
      }
      if (Array.isArray(data.loads) && data.loads.length) {
        // A per-floor table of a different size replaces the baseline rows;
        // a same-size table only carries the stored kVA values.
        if (data.loads.length !== merged.loads.length) {
          merged.loads = data.loads;
        } else {
          data.loads.forEach((r, idx) => {
            if (merged.loads[idx] && r.kva != null && r.kva !== '') {
              merged.loads[idx].kva = r.kva;
            }
          });
        }
      }
      if (Array.isArray(data.risks) && data.risks.length) {
        merged.risks = data.risks;
      }
      if (Array.isArray(data.decisions) && data.decisions.length) {
        data.decisions.forEach((d, idx) => {
          if (merged.decisions[idx]) {
            if (d.status) merged.decisions[idx].status = d.status;
            if (d.answer) merged.decisions[idx].answer = d.answer;
          }
        });
      }
      if (Array.isArray(data.emsSample) && data.emsSample.length) {
        merged.emsSample = data.emsSample;
      }
      if (Array.isArray(data.plans) && data.plans.length) {
        merged.plans = data.plans;
      }
      if (Array.isArray(data.raci) && data.raci.length) {
        merged.raci = data.raci;
      }
      if (Array.isArray(data.videos)) {
        merged.videos = data.videos;
      }

      return merged;
    }

    subscribe(callback) {
      if (typeof callback === 'function') {
        this.listeners.push(callback);
      }
      return () => {
        this.listeners = this.listeners.filter(cb => cb !== callback);
      };
    }

    notify(changeContext = {}) {
      this.listeners.forEach(cb => {
        try {
          cb(this.state, changeContext);
        } catch (e) {
          console.error('Error in subscriber callback:', e);
        }
      });
    }

    save(silent = false) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
        this.notifySyncStatus('saved');
        if (!silent) {
          this.notify({ type: 'save' });
        }
      } catch (err) {
        console.error('LocalStorage write failed:', err);
        this.notifySyncStatus('error');
      }

      this.scheduleCloudPush();

      if (this.fileHandle) {
        this.saveToFileHandle();
      }
    }

    notifySyncStatus(status) {
      const dot = document.querySelector('.sync-dot');
      const text = document.querySelector('.sync-text');
      if (!dot || !text) return;

      if (status === 'saved') {
        dot.className = 'sync-dot';
        text.textContent = this.cloudDirty ? 'Saved on device…' : 'Auto-Saved';
      } else if (status === 'saving') {
        dot.className = 'sync-dot saving';
        text.textContent = 'Saving...';
      } else if (status === 'synced') {
        dot.className = 'sync-dot';
        text.textContent = 'Synced Online';
      } else if (status === 'offline') {
        dot.className = 'sync-dot offline';
        text.textContent = this.cloudDirty ? 'Offline – saved on this device' : 'Offline';
      } else if (status === 'local') {
        dot.className = 'sync-dot offline';
        text.textContent = 'Not saved online';
      } else if (status === 'error') {
        dot.className = 'sync-dot offline';
        text.textContent = 'Storage Full';
      }
    }

    get(path) {
      if (!path) return this.state;
      return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), this.state);
    }

    set(path, value, autoSave = true) {
      const keys = path.split('.');
      let current = this.state;
      for (let i = 0; i < keys.length - 1; i++) {
        const k = keys[i];
        if (current[k] == null) {
          current[k] = {};
        }
        current = current[k];
      }
      current[keys[keys.length - 1]] = value;

      if (autoSave) {
        this.save();
      }
    }

    resetToBaseline() {
      this.state = clone(BASE_PROJECT_DATA);
      this.save();
      this.notify({ type: 'reset' });
    }

    exportJson() {
      const exportData = clone(this.state);
      exportData.meta.lastUpdated = new Date().toISOString().slice(0, 10);
      const jsonStr = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `SmartGreenBuilding-ProjectData-${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return true;
    }

    importJson(jsonString) {
      try {
        const parsed = JSON.parse(jsonString);
        if (!parsed.tasks && !parsed.meta) {
          throw new Error('Invalid project structure: Missing tasks or meta');
        }
        this.state = this.mergeWithBaseline(parsed);
        this.save();
        this.notify({ type: 'import' });
        return { success: true };
      } catch (err) {
        console.error('Import error:', err);
        return { success: false, message: err.message };
      }
    }

    async connectToFileOnDisk() {
      if (!window.showSaveFilePicker) {
        return { success: false, message: 'File System Access API is not supported in this browser. Please use Chrome/Edge or Export JSON.' };
      }
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: `SmartGreenBuilding_ProjectData.json`,
          types: [{
            description: 'JSON Files',
            accept: { 'application/json': ['.json'] }
          }]
        });
        this.fileHandle = handle;
        await this.saveToFileHandle();
        return { success: true, fileName: handle.name };
      } catch (err) {
        if (err.name === 'AbortError') return { cancelled: true };
        return { success: false, message: err.message };
      }
    }

    async saveToFileHandle() {
      if (!this.fileHandle) return;
      try {
        const writable = await this.fileHandle.createWritable();
        await writable.write(JSON.stringify(this.state, null, 2));
        await writable.close();
      } catch (e) {
        console.warn('Direct file write failed:', e);
      }
    }

    // Calculated / Derived metrics
    getVariance(task) {
      if (!task.uFinish || !task.bFinish) return null;
      const u = parseDate(task.uFinish);
      const b = parseDate(task.bFinish);
      if (!u || !b) return null;
      return Math.round((u - b) / DAY_MS);
    }

    getTaskStatus(task) {
      if (task.reported === 'Done' || Number(task.pct) === 100) return 'Done';
      const v = this.getVariance(task);
      if (v == null) return 'No update';
      if (v <= 0) return 'On track';
      if (v <= 7) return 'At risk';
      return 'Late';
    }

    hasUpdate() {
      return (
        this.state.meta.updateProvided ||
        this.state.tasks.some(t => t.uFinish || (t.pct !== null && t.pct !== '' && !isNaN(t.pct)))
      );
    }

    getWeightedPct(taskList = null) {
      const list = taskList || this.state.tasks;
      const valid = list.filter(t => t.pct !== null && t.pct !== '' && !isNaN(t.pct));
      if (!valid.length) return null;

      let totalWeight = 0;
      let weightedSum = 0;

      valid.forEach(t => {
        let weight = 1;
        if (t.bStart && t.bFinish) {
          const s = parseDate(t.bStart);
          const f = parseDate(t.bFinish);
          if (s && f) {
            weight = Math.max(1, Math.round((f - s) / DAY_MS));
          }
        }
        weightedSum += weight * Number(t.pct);
        totalWeight += weight;
      });

      return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : null;
    }

    getDaysToSubmission() {
      const sub = parseDate(this.state.meta.submission);
      if (!sub) return 0;
      return Math.ceil((sub - getToday()) / DAY_MS);
    }

    getSameDayWorkloadWarnings() {
      const groups = {};
      this.state.tasks.forEach(t => {
        if (t.owner && t.bFinish && this.getTaskStatus(t) !== 'Done') {
          const key = `${t.owner}|${t.bFinish}`;
          if (!groups[key]) groups[key] = [];
          groups[key].push(t);
        }
      });
      return Object.entries(groups)
        .filter(([, tasks]) => tasks.length >= 3)
        .map(([key, tasks]) => {
          const [owner, date] = key.split('|');
          return { owner, date, tasks, count: tasks.length };
        });
    }

    getRiskScore(risk) {
      const l = Number(risk.L) || 1;
      const i = Number(risk.I) || 1;
      return l * i;
    }
  }

  window.SGBStore = new DataStore();
  window.SGB_BASE = BASE_PROJECT_DATA;
  window.SGB_UTILS = {
    clone,
    parseDate,
    formatDate,
    getToday,
    DAY_MS,
    readImageCompressed
  };
})(window);
