'use strict';

const TIME_EPSILON = 1e-6;
const DAY2HOUR = 24;
const HOUR2DAY = 1 / DAY2HOUR;
const HOUR2MINUTE = 60;
const MINUTE2SECOND = 60;
const DAY2MINUTE = DAY2HOUR * HOUR2MINUTE;
const DAY2SECOND = DAY2HOUR * HOUR2MINUTE * MINUTE2SECOND;
const SECOND2DAY = 1 / DAY2SECOND;
const HOUR2SECOND = HOUR2MINUTE * MINUTE2SECOND;
const WEEK2DAY = 7;
const WEEK2SECOND = WEEK2DAY * DAY2SECOND;
const MINUTE2DAY = 1 / DAY2MINUTE;

const DELTA_TAI_TT = -32.184;
const DELTA_TAI_GPST = 19.0;
const DELTA_TAI_BDT = 33.0;
const DELTA_TAI_UTC = 10.0;
const DELTA_GLOT_UTC = 3 * HOUR2SECOND;

const UTC_LEAP_SEC = [
  [1, 27, 57754], [1, 26, 57204], [1, 25, 56109], [1, 24, 54832],
  [1, 23, 53736], [1, 22, 51179], [1, 21, 50630], [1, 20, 50083],
  [1, 19, 49534], [1, 18, 49169], [1, 17, 48804], [1, 16, 48257],
  [1, 15, 47892], [1, 14, 47161], [1, 13, 46247], [1, 12, 45516],
  [1, 11, 45151], [1, 10, 44786], [1, 9, 44239], [1, 8, 43874],
  [1, 7, 43509], [1, 6, 43144], [1, 5, 42778], [1, 4, 42413],
  [1, 3, 42048], [1, 2, 41683], [1, 1, 41499],
];

const ORD0_MJD = 0;
const ORD0_YEAR = 1858;
const ORD0_MONTH = 11;
const ORD0_DAY = 17;
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DAYS_BEFORE_MONTH = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

const TimeSys = {
  NONE: 'NONE',
  TAI: 'TAI',
  TT: 'TT',
  UTC: 'UTC',
  GPST: 'GPST',
  GLONASST: 'GLONASST',
  BDT: 'BDT',
  GST: 'GST',
};

const TimeForm = {
  DATE_TIME: 'DATE_TIME',
  YEAR_DOY_SOD: 'YEAR_DOY_SOD',
  WEEK_SOW: 'WEEK_SOW',
  MJD: 'MJD',
  RJD_SOD: 'RJD_SOD',
};

const GUI_SYSTEMS = [
  TimeSys.TAI,
  TimeSys.TT,
  TimeSys.UTC,
  TimeSys.GPST,
  TimeSys.GLONASST,
  TimeSys.BDT,
  TimeSys.GST,
];

const FORM_META = {
  [TimeForm.DATE_TIME]: { label: '年/月/日 时:分:秒', hint: '年/月/日    时:分:秒' },
  [TimeForm.YEAR_DOY_SOD]: { label: '年 年积日 天内秒', hint: '年    年积日    天内秒' },
  [TimeForm.WEEK_SOW]: { label: '周 周内秒', hint: '周    周内秒' },
  [TimeForm.MJD]: { label: '简化儒略日 (MJD)', hint: 'MJD' },
  [TimeForm.RJD_SOD]: { label: '约化儒略日 (RJD)', hint: '日    天内秒' },
};

function formsFor(sys) {
  if (sys === TimeSys.GPST || sys === TimeSys.BDT || sys === TimeSys.GST) {
    return [
      TimeForm.DATE_TIME,
      TimeForm.YEAR_DOY_SOD,
      TimeForm.WEEK_SOW,
      TimeForm.MJD,
      TimeForm.RJD_SOD,
    ];
  }

  return [TimeForm.DATE_TIME, TimeForm.YEAR_DOY_SOD, TimeForm.MJD, TimeForm.RJD_SOD];
}

function fail(message) {
  throw new Error(message);
}

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function divTrunc(a, b) {
  return Math.trunc(a / b);
}

function ymd2ord(year, month, day) {
  if (month < 1 || month > 12) {
    fail('invalid month');
  }

  const maxDim = isLeapYear(year) && month === 2 ? 29 : DAYS_IN_MONTH[month - 1];

  if (day < 1 || day > maxDim) {
    fail('invalid day');
  }

  let refYear = divTrunc(year, 400) * 400 + 1 - (year < 0 || year % 400 === 0 ? 400 : 0);
  let dby = (year - refYear) * 365 + divTrunc(year - refYear, 4)
    - divTrunc(year - refYear, 100) + divTrunc(year - refYear, 400);
  let dbm = DAYS_BEFORE_MONTH[month - 1] + (isLeapYear(year) && month > 2 ? 1 : 0);
  let ord = dby + dbm + day;
  const refYear0 = divTrunc(ORD0_YEAR, 400) * 400 + 1
    - (ORD0_YEAR < 0 || ORD0_YEAR % 400 === 0 ? 400 : 0);

  dby = (ORD0_YEAR - refYear0) * 365 + divTrunc(ORD0_YEAR - refYear0, 4)
    - divTrunc(ORD0_YEAR - refYear0, 100) + divTrunc(ORD0_YEAR - refYear0, 400);
  dbm = DAYS_BEFORE_MONTH[ORD0_MONTH - 1] + (isLeapYear(ORD0_YEAR) && ORD0_MONTH > 2 ? 1 : 0);
  ord += divTrunc(refYear - refYear0, 400) * (400 * 365 + 97) - dby - dbm - ORD0_DAY;
  return ord;
}

function ord2ymd(ord) {
  const di4y = 4 * 365 + 1;
  const di100y = 25 * di4y - 1;
  const di400y = 4 * di100y + 1;
  let refYear = divTrunc(ORD0_YEAR, 400) * 400 + 1
    - (ORD0_YEAR < 0 || ORD0_YEAR % 400 === 0 ? 400 : 0);

  ord += (ORD0_YEAR - refYear) * 365 + divTrunc(ORD0_YEAR - refYear, 4)
    - divTrunc(ORD0_YEAR - refYear, 100) + divTrunc(ORD0_YEAR - refYear, 400);
  ord += DAYS_BEFORE_MONTH[ORD0_MONTH - 1] + (isLeapYear(ORD0_YEAR) && ORD0_MONTH === 2 ? 1 : 0);
  ord += ORD0_DAY;

  if (ord <= 0) {
    const n400 = divTrunc(1 - ord, 400 * 365 + 97) + 1;
    refYear -= n400 * 400;
    ord += n400 * (400 * 365 + 97);
  }

  ord -= 1;
  let n400 = divTrunc(ord, di400y);
  ord %= di400y;
  let n100 = divTrunc(ord, di100y);
  ord %= di100y;
  let n4 = divTrunc(ord, di4y);
  ord %= di4y;
  let n1 = divTrunc(ord, 365);
  ord %= 365;

  let year = 400 * n400 + 100 * n100 + 4 * n4 + n1 + refYear;

  if ((n1 === 4 || n100 === 4) && ord === 0) {
    return { year: year - 1, month: 12, day: 31 };
  }

  let month = (ord + 50) >> 5;
  let dbm = DAYS_BEFORE_MONTH[month - 1] + (isLeapYear(year) && month > 2 ? 1 : 0);

  if (dbm > ord) {
    month -= 1;
    dbm -= DAYS_IN_MONTH[month - 1] + (isLeapYear(year) && month === 2 ? 1 : 0);
  }

  return { year, month, day: ord - dbm + 1 };
}

function getLeapSec(mjd) {
  let value = 0;
  let total = 0;

  for (let i = 0; i < UTC_LEAP_SEC.length; i += 1) {
    const leapVal = UTC_LEAP_SEC[i][0];
    const leapTot = UTC_LEAP_SEC[i][1];
    const mjdTmp = UTC_LEAP_SEC[i][2];

    if (mjd + 1 === mjdTmp) {
      value = leapVal;
    }

    if (mjd >= mjdTmp) {
      total = leapTot;
      break;
    }
  }

  return { value, total };
}

class CalendarDate {
  constructor(ord) {
    this.ord = ord || 0;
  }

  static fromYmd(year, month, day) {
    return new CalendarDate(ymd2ord(year, month, day));
  }

  static fromYearDoy(year, doy) {
    const maxDoy = isLeapYear(year) ? 366 : 365;

    if (doy < 1 || doy > maxDoy) {
      fail('invalid day of year');
    }

    return new CalendarDate(ymd2ord(year, 1, 1) + doy - 1);
  }

  ymd() {
    return ord2ymd(this.ord);
  }

  yearDoy() {
    const ymd = this.ymd();
    const doy = DAYS_BEFORE_MONTH[ymd.month - 1]
      + (isLeapYear(ymd.year) && ymd.month > 2 ? 1 : 0)
      + ymd.day;
    return { year: ymd.year, doy };
  }

  add(days) {
    return new CalendarDate(this.ord + days);
  }

  sub(other) {
    return this.ord - other.ord;
  }
}

class Time {
  constructor(sys, ordInt, ordDec) {
    this.sys = sys || TimeSys.NONE;
    this.ordInt = ordInt || 0;
    this.ordDec = ordDec || 0;
    this.judgeOrd();
  }

  judgeOrd() {
    const tmp = Math.floor(this.ordDec);
    this.ordInt += tmp;
    this.ordDec -= tmp;

    if (Math.abs(this.ordDec) * DAY2SECOND < TIME_EPSILON) {
      this.ordDec = 0;
    }

    if (Math.abs(this.ordDec - 1) * DAY2SECOND < TIME_EPSILON) {
      this.ordInt += 1;
      this.ordDec = 0;
    }
  }

  clone() {
    return new Time(this.sys, this.ordInt, this.ordDec);
  }

  static fromSeconds(seconds) {
    const tmp = seconds * SECOND2DAY;
    const ordInt = Math.floor(tmp);
    return new Time(TimeSys.NONE, ordInt, tmp - ordInt);
  }

  static fromDateTime(sys, year, month, day, hour, minute, second) {
    if (hour < 0 || hour > 23) {
      fail('invalid hour');
    }

    if (minute < 0 || minute > 59) {
      fail('invalid minute');
    }

    const ordInt = ymd2ord(year, month, day);
    const mjd = ordInt + ORD0_MJD;
    let leapVal = 0;
    let leapTot = 0;

    if (sys === TimeSys.UTC) {
      const leap = getLeapSec(mjd);
      leapVal = leap.value;
      leapTot = leap.total;

      if (hour !== 23 || minute !== 59) {
        leapVal = 0;
      }
    } else if (sys === TimeSys.GLONASST) {
      const leap = hour >= 3 ? getLeapSec(mjd) : getLeapSec(mjd - 1);
      leapVal = leap.value;
      leapTot = leap.total;

      if (hour !== 2 || minute !== 59) {
        leapVal = 0;
      }
    }

    const maxSec = MINUTE2SECOND + leapVal;

    if (second < 0 || second >= maxSec) {
      fail('invalid second');
    }

    const ordDec = hour * HOUR2DAY + minute * MINUTE2DAY + (second + leapTot) * SECOND2DAY;
    return new Time(sys, ordInt, ordDec);
  }

  static fromYearDoySod(sys, year, doy, sod) {
    const maxDoy = isLeapYear(year) ? 366 : 365;

    if (doy < 1 || doy > maxDoy) {
      fail('invalid day of year');
    }

    const ordInt = ymd2ord(year, 1, 1) + doy - 1;
    const mjd = ordInt + ORD0_MJD;
    let leapVal = 0;
    let leapTot = 0;

    if (sys === TimeSys.UTC) {
      const leap = getLeapSec(mjd);
      leapVal = leap.value;
      leapTot = leap.total;
    } else if (sys === TimeSys.GLONASST) {
      const leap = getLeapSec(mjd - 1);
      leapVal = leap.value;
      leapTot = leap.total;
    }

    const maxSod = DAY2SECOND + leapVal;

    if (sod < 0 || sod >= maxSod) {
      fail('invalid second of day');
    }

    return new Time(sys, ordInt, (sod + leapTot) * SECOND2DAY);
  }

  static fromWeekSow(sys, week, sow) {
    if (sow < 0 || sow >= WEEK2SECOND) {
      fail('invalid second of week');
    }

    const dt = new Time(sys, week * WEEK2DAY, sow * SECOND2DAY);

    if (sys === TimeSys.GPST) {
      return TIME_GPST0.add(dt);
    }

    if (sys === TimeSys.BDT) {
      return TIME_BDT0.add(dt);
    }

    if (sys === TimeSys.GST) {
      return TIME_GST0.add(dt);
    }

    return dt;
  }

  static fromMjd(sys, mjd) {
    const mjdInt = Math.floor(mjd);
    let leapVal = 0;
    let leapTot = 0;

    if (sys === TimeSys.UTC) {
      const leap = getLeapSec(mjdInt);
      leapVal = leap.value;
      leapTot = leap.total;
    } else if (sys === TimeSys.GLONASST) {
      const leap = getLeapSec(mjdInt - 1);
      leapVal = leap.value;
      leapTot = leap.total;
    }

    const ordInt = mjdInt - ORD0_MJD;
    const maxSod = DAY2SECOND + leapVal;
    const ordDec = ((mjd - mjdInt) * maxSod + leapTot) * SECOND2DAY;
    return new Time(sys, ordInt, ordDec);
  }

  static now(sys) {
    const sec = Date.now() / 1000;
    const tai = Time.fromYearDoySod(TimeSys.TAI, 1970, 1, 0).add(Time.fromSeconds(sec));
    const dt = tai.dateTime();
    return Time.fromDateTime(sys, dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second);
  }

  add(other) {
    const t = this.clone();
    t.ordDec += other.ordDec;
    t.ordInt += other.ordInt;
    t.judgeOrd();
    return t;
  }

  sub(other) {
    if (other.sys === TimeSys.NONE) {
      const t = this.clone();
      t.sys = TimeSys.NONE;
      t.ordDec -= other.ordDec;
      t.ordInt -= other.ordInt;
      t.judgeOrd();
      return t;
    }

    const t1 = this.converted(other.sys);
    const result = new Time(TimeSys.NONE, t1.ordInt, t1.ordDec);
    result.ordDec -= other.ordDec;
    result.ordInt -= other.ordInt;
    result.judgeOrd();
    return result;
  }

  converted(sys) {
    const t = this.clone();
    t.convert(sys);
    return t;
  }

  convert(sys) {
    if (sys === this.sys) {
      return;
    }

    if (
      this.sys === TimeSys.NONE
      || sys === TimeSys.NONE
      || (this.sys === TimeSys.GPST && sys === TimeSys.GST)
      || (this.sys === TimeSys.GST && sys === TimeSys.GPST)
    ) {
      this.sys = sys;
      return;
    }

    const deltasToTai = {
      [TimeSys.TT]: DELTA_TAI_TT,
      [TimeSys.UTC]: DELTA_TAI_UTC,
      [TimeSys.GPST]: DELTA_TAI_GPST,
      [TimeSys.GLONASST]: DELTA_TAI_UTC - DELTA_GLOT_UTC,
      [TimeSys.BDT]: DELTA_TAI_BDT,
      [TimeSys.GST]: DELTA_TAI_GPST,
    };

    if (deltasToTai[this.sys] !== undefined) {
      this.addSeconds(deltasToTai[this.sys]);
    }

    this.sys = TimeSys.TAI;

    const deltasFromTai = {
      [TimeSys.TT]: -DELTA_TAI_TT,
      [TimeSys.UTC]: -DELTA_TAI_UTC,
      [TimeSys.GPST]: -DELTA_TAI_GPST,
      [TimeSys.GLONASST]: -(DELTA_TAI_UTC - DELTA_GLOT_UTC),
      [TimeSys.BDT]: -DELTA_TAI_BDT,
      [TimeSys.GST]: -DELTA_TAI_GPST,
    };

    if (deltasFromTai[sys] !== undefined) {
      this.addSeconds(deltasFromTai[sys]);
    }

    this.sys = sys;
  }

  addSeconds(sec) {
    const other = Time.fromSeconds(sec);
    this.ordDec += other.ordDec;
    this.ordInt += other.ordInt;
    this.judgeOrd();
  }

  leapState(mjd) {
    if (this.sys === TimeSys.UTC) {
      return getLeapSec(mjd);
    }

    if (this.sys === TimeSys.GLONASST) {
      return getLeapSec(mjd - 1);
    }

    return { value: 0, total: 0 };
  }

  normalizeSod() {
    let mjd = this.ordInt + ORD0_MJD;
    let ordInt = this.ordInt;
    let ordDec = this.ordDec;
    let leap = this.leapState(mjd);
    let maxSod = DAY2SECOND + leap.value;
    let sod = ordDec * DAY2SECOND - leap.total;

    while (true) {
      leap = this.leapState(mjd);
      maxSod = DAY2SECOND + leap.value;
      sod = ordDec * DAY2SECOND - leap.total;

      if (sod < -TIME_EPSILON) {
        mjd -= 1;
        ordInt -= 1;
        ordDec += 1;
      } else if (sod > maxSod - TIME_EPSILON) {
        mjd += 1;
        ordInt += 1;
        ordDec -= 1;
      } else {
        break;
      }
    }

    if (Math.abs(sod) < TIME_EPSILON) {
      sod = 0;
    }

    return { mjd, ordInt, ordDec, leapVal: leap.value, leapTot: leap.total, sod, maxSod };
  }

  dateTime() {
    const state = this.normalizeSod();
    const ymd = ord2ymd(state.ordInt);
    let sod = state.sod;
    let hour = 0;

    for (let i = 0; i < DAY2HOUR; i += 1) {
      let leapTot = 0;

      if (this.sys === TimeSys.UTC && i === 23) {
        leapTot = state.leapVal;
      } else if (this.sys === TimeSys.GLONASST && i === 2) {
        leapTot = state.leapVal;
      }

      hour = i;

      if (sod - HOUR2SECOND - leapTot < -TIME_EPSILON) {
        break;
      }

      sod -= HOUR2SECOND + leapTot;
    }

    let minute = 0;

    for (let i = 0; i < HOUR2MINUTE; i += 1) {
      let leapTot = 0;

      if (this.sys === TimeSys.UTC && hour === 23 && i === 59) {
        leapTot = state.leapVal;
      } else if (this.sys === TimeSys.GLONASST && hour === 2 && i === 59) {
        leapTot = state.leapVal;
      }

      minute = i;

      if (sod - MINUTE2SECOND - leapTot < -TIME_EPSILON) {
        break;
      }

      sod -= MINUTE2SECOND + leapTot;
    }

    let second = sod;

    if (Math.abs(second) < TIME_EPSILON) {
      second = 0;
    }

    return {
      year: ymd.year,
      month: ymd.month,
      day: ymd.day,
      hour,
      minute,
      second,
    };
  }

  yearDoySod() {
    const state = this.normalizeSod();
    const year = ord2ymd(state.ordInt).year;
    const doy = state.ordInt - ymd2ord(year, 1, 1) + 1;
    return { year, doy, sod: state.sod };
  }

  weekSow() {
    let dt;

    if (this.sys === TimeSys.GPST) {
      dt = this.sub(TIME_GPST0);
    } else if (this.sys === TimeSys.BDT) {
      dt = this.sub(TIME_BDT0);
    } else if (this.sys === TimeSys.GST) {
      dt = this.sub(TIME_GST0);
    } else {
      dt = new Time(TimeSys.NONE, this.ordInt, this.ordDec);
    }

    let week = divTrunc(dt.ordInt, WEEK2DAY);
    let sow = ((dt.ordInt % WEEK2DAY) + dt.ordDec) * DAY2SECOND;

    if (sow < -TIME_EPSILON) {
      sow += WEEK2SECOND;
      week -= 1;
    }

    if (Math.abs(sow) < TIME_EPSILON) {
      sow = 0;
    }

    return { week, sow };
  }

  mjd() {
    let mjdInt = this.ordInt + ORD0_MJD;
    let ordDec = this.ordDec;
    let leap = this.leapState(mjdInt);
    let sod = ordDec * DAY2SECOND - leap.total;
    let maxSod = DAY2SECOND + leap.value;

    while (true) {
      leap = this.leapState(mjdInt);
      sod = ordDec * DAY2SECOND - leap.total;
      maxSod = DAY2SECOND + leap.value;

      if (sod < -TIME_EPSILON) {
        mjdInt -= 1;
        ordDec += 1;
      } else if (sod > maxSod - TIME_EPSILON) {
        mjdInt += 1;
        ordDec -= 1;
      } else {
        break;
      }
    }

    if (Math.abs(sod) < TIME_EPSILON) {
      sod = 0;
    }

    return mjdInt + sod / maxSod;
  }
}

const TIME_GPST0 = Time.fromDateTime(TimeSys.GPST, 1980, 1, 6, 0, 0, 0);
const TIME_BDT0 = Time.fromDateTime(TimeSys.BDT, 2006, 1, 1, 0, 0, 0);
const TIME_GST0 = Time.fromDateTime(TimeSys.GST, 1999, 8, 22, 0, 0, 0);

function splitWhitespace(text) {
  return text.trim().split(/\s+/).filter((part) => part.length > 0);
}

function parseIntStrict(text) {
  if (!/^[+-]?\d+$/.test(text)) {
    fail('cannot parse integer');
  }

  const value = Number(text);

  if (!Number.isSafeInteger(value)) {
    fail('cannot parse integer');
  }

  return value;
}

function parseFloatStrict(text) {
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) {
    fail('cannot parse number');
  }

  const value = Number(text);

  if (!Number.isFinite(value)) {
    fail('cannot parse number');
  }

  return value;
}

function parseField(sys, form, text) {
  const parts = splitWhitespace(text);

  if (form === TimeForm.DATE_TIME) {
    if (parts.length !== 2) {
      fail('invalid date/time');
    }

    const date = parts[0].split('/');
    const clock = parts[1].split(':');

    if (date.length !== 3 || clock.length !== 3) {
      fail('invalid date/time');
    }

    return Time.fromDateTime(
      sys,
      parseIntStrict(date[0]),
      parseIntStrict(date[1]),
      parseIntStrict(date[2]),
      parseIntStrict(clock[0]),
      parseIntStrict(clock[1]),
      parseFloatStrict(clock[2]),
    );
  }

  if (form === TimeForm.YEAR_DOY_SOD) {
    if (parts.length !== 3) {
      fail('invalid year/doy/sod');
    }

    return Time.fromYearDoySod(
      sys,
      parseIntStrict(parts[0]),
      parseIntStrict(parts[1]),
      parseFloatStrict(parts[2]),
    );
  }

  if (form === TimeForm.WEEK_SOW) {
    if (parts.length !== 2) {
      fail('invalid week/sow');
    }

    return Time.fromWeekSow(sys, parseIntStrict(parts[0]), parseFloatStrict(parts[1]));
  }

  if (form === TimeForm.MJD) {
    if (parts.length !== 1) {
      fail('invalid MJD');
    }

    return Time.fromMjd(sys, parseFloatStrict(parts[0]));
  }

  if (form === TimeForm.RJD_SOD) {
    if (parts.length !== 2) {
      fail('invalid RJD');
    }

    const rjd = parseFloatStrict(parts[0]);
    const sod = parseFloatStrict(parts[1]);
    const rjdInt = Math.floor(rjd);
    const frac = rjd - rjdInt;

    if (Math.abs(frac - 0.5) > TIME_EPSILON) {
      fail('invalid RJD');
    }

    const date = CalendarDate.fromYmd(2000, 1, 2).add(rjdInt);
    const yearDoy = date.yearDoy();
    return Time.fromYearDoySod(sys, yearDoy.year, yearDoy.doy, sod);
  }

  fail('invalid time form');
}

function padSeconds(second) {
  const text = second.toFixed(5);
  return text.length >= 8 ? text : text.padStart(8, '0');
}

function formatField(time, form) {
  if (form === TimeForm.DATE_TIME) {
    const dt = time.dateTime();
    return `${dt.year}/${dt.month}/${dt.day}    ${dt.hour}:${dt.minute}:${padSeconds(dt.second)}`;
  }

  if (form === TimeForm.YEAR_DOY_SOD) {
    const yds = time.yearDoySod();
    return `${yds.year}    ${yds.doy}    ${yds.sod.toFixed(5)}`;
  }

  if (form === TimeForm.WEEK_SOW) {
    const ws = time.weekSow();
    return `${ws.week}    ${ws.sow.toFixed(5)}`;
  }

  if (form === TimeForm.MJD) {
    return time.mjd().toFixed(5);
  }

  if (form === TimeForm.RJD_SOD) {
    const yds = time.yearDoySod();
    const date = CalendarDate.fromYearDoy(yds.year, yds.doy);
    const rjd = date.sub(CalendarDate.fromYmd(2000, 1, 1)) - 0.5;
    return `${rjd.toFixed(1)}    ${yds.sod.toFixed(5)}`;
  }

  fail('invalid time form');
}

function convertAll(time) {
  const result = {};

  for (let i = 0; i < GUI_SYSTEMS.length; i += 1) {
    const sys = GUI_SYSTEMS[i];
    const converted = time.converted(sys);
    const forms = formsFor(sys);
    result[sys] = {};

    for (let j = 0; j < forms.length; j += 1) {
      result[sys][forms[j]] = formatField(converted, forms[j]);
    }
  }

  return result;
}

function emptyFields() {
  const fields = {};
  const cache = {};

  for (let i = 0; i < GUI_SYSTEMS.length; i += 1) {
    const sys = GUI_SYSTEMS[i];
    const forms = formsFor(sys);
    fields[sys] = [];
    cache[sys] = {};

    for (let j = 0; j < forms.length; j += 1) {
      const form = forms[j];
      fields[sys].push({
        form,
        label: FORM_META[form].label,
        hint: FORM_META[form].hint,
        value: '',
      });
      cache[sys][form] = '';
    }
  }

  return { fields, cache };
}

window.TimeConverter = {
  TimeSys,
  TimeForm,
  GUI_SYSTEMS,
  Time,
  formsFor,
  parseField,
  formatField,
  convertAll,
  emptyFields,
};
