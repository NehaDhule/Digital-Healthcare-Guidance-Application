import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from './AuthContext';
import healthApiService from './healthApiService';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const GOOGLE_FIT_SCOPES = [
  'https://www.googleapis.com/auth/fitness.activity.read',
  'https://www.googleapis.com/auth/fitness.heart_rate.read',
  'https://www.googleapis.com/auth/fitness.body.read',
  'https://www.googleapis.com/auth/fitness.blood_pressure.read',
  'https://www.googleapis.com/auth/fitness.blood_glucose.read',
  'https://www.googleapis.com/auth/fitness.body_temperature.read',
  'https://www.googleapis.com/auth/fitness.oxygen_saturation.read',
  'https://www.googleapis.com/auth/fitness.sleep.read',
].join(' ');

const DEFAULT_STATS = {
  steps: null,
  heartRate: null,
  calories: null,
  sleep: null,
  bmi: null,
  bmiValue: null,
  risk: null,
  riskScore: null,
  riskColor: null,
  riskFactors: [],
  bodyTemperature: null,
  bloodOxygenLevel: null,
  respiratoryRate: null,
  stressLevel: null,
};

const getUserKey = (user) => user?.id || user?._id || user?.email || null;
const getStatsCacheKey = (userId) => `dashboard_stats_${userId}`;

const getStartOfDayMillis = (daysAgo = 0) => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  return start.getTime();
};

const parseAggregateValue = (point) => {
  const value = point?.value?.[0];
  if (!value) return 0;
  if (typeof value.intVal === 'number') return value.intVal;
  if (typeof value.fpVal === 'number') return value.fpVal;
  return 0;
};

const aggregateDataSet = (dataset) => {
  const points = dataset?.point || [];
  return points.reduce((total, point) => total + parseAggregateValue(point), 0);
};

const getWindowEndMillis = (daysAgo = 0) => {
  return daysAgo === 0 ? Date.now() : getStartOfDayMillis(daysAgo - 1);
};

const googleFitApiRequest = async(accessToken, path, options = {}) => {
  const method = options.method || 'GET';
  const body = options.body;
  const payload = await healthApiService.proxyGoogleFitRequest({
    accessToken,
    path,
    method,
    body,
  });

  return {
    ok: Boolean(payload?.ok),
    status: payload?.status || 500,
    json: async() => payload?.data || {},
  };
};

const getValidNumber = (...values) => {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return value;
    }
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return null;
};

// Health Tips Generator Functions
const generateHealthTips = (userData) => {
  const tips = [];

  if (!userData) return tips;

  const {
    steps,
    heartRate,
    sleepHours,
    stressLevel,
    bloodOxygenLevel: spo2,
    bodyTemperature,
    calories,
    weight,
    height,
    exerciseMinutes,
  } = userData;

  // Steps Check (< 3000)
  if (typeof steps === 'number' && steps < 3000) {
    tips.push({
      type: 'activity',
      severity: 'warning',
      title: 'Increase Your Activity',
      message: `You've walked only ${steps} steps today. Aim for 10,000 steps daily.`,
      action: 'Try a 30-minute walk to boost your activity level.',
    });
  }

  // Heart Rate Check (> 100)
  if (typeof heartRate === 'number' && heartRate > 100) {
    tips.push({
      type: 'heart',
      severity: 'caution',
      title: 'High Resting Heart Rate',
      message: `Your heart rate is ${heartRate} bpm, which is elevated at rest.`,
      action: 'Take deep breaths, relax, and try meditation for 10 minutes.',
    });
  }

  // Sleep Hours Check (< 6)
  if (typeof sleepHours === 'number' && sleepHours < 6) {
    tips.push({
      type: 'sleep',
      severity: 'warning',
      title: 'Improve Your Sleep',
      message: `You're getting only ${sleepHours} hours of sleep. Aim for 7-9 hours.`,
      action: 'Create a consistent sleep schedule and avoid screens before bed.',
    });
  }

  // Stress Level Check (>= 5 on 0-100 scale, adjust if needed)
  if (typeof stressLevel === 'number' && stressLevel >= 50) {
    tips.push({
      type: 'stress',
      severity: 'warning',
      title: 'High Stress Levels',
      message: `Your stress level is at ${stressLevel}%. This may impact your health.`,
      action: 'Practice relaxation techniques: yoga, meditation, or deep breathing exercises.',
    });
  }

  // SpO2 Check (< 95%)
  if (typeof spo2 === 'number' && spo2 < 95) {
    tips.push({
      type: 'oxygen',
      severity: 'alert',
      title: 'Low Blood Oxygen Level',
      message: `Your SpO2 is ${spo2}%. Normal is 95-100%.`,
      action: 'Ensure proper ventilation, do breathing exercises, or consult a doctor if persistent.',
    });
  }

  // Temperature Check (> 38°C or > 100.4°F)
  if (typeof bodyTemperature === 'number') {
    const isFahrenheit = bodyTemperature > 50; // Rough detection
    const tempLimit = isFahrenheit ? 100.4 : 38;

    if (bodyTemperature > tempLimit) {
      tips.push({
        type: 'fever',
        severity: 'alert',
        title: 'Fever Alert',
        message: `Your temperature is ${bodyTemperature}°${isFahrenheit ? 'F' : 'C'}, indicating a fever.`,
        action: 'Stay hydrated, rest, and seek medical attention if fever persists over 2 days.',
      });
    }
  }

  // Exercise Minutes Check
  if (typeof exerciseMinutes === 'number' && exerciseMinutes < 30) {
    tips.push({
      type: 'exercise',
      severity: 'info',
      title: 'Increase Exercise',
      message: `You've exercised ${exerciseMinutes} minutes today. WHO recommends 150 minutes/week.`,
      action: 'Aim for at least 30 minutes of moderate exercise daily.',
    });
  }

  // Calories Check (if weight and height available for BMI)
  if (typeof calories === 'number' && typeof weight === 'number' && typeof height === 'number') {
    const heightInMeters = height / 100;
    const bmi = weight / (heightInMeters * heightInMeters);

    if (bmi < 18.5) {
      tips.push({
        type: 'nutrition',
        severity: 'info',
        title: 'Nutrition Guidance',
        message: `Your BMI is ${bmi.toFixed(1)} (Underweight). Calories: ${calories} kcal.`,
        action: 'Increase caloric intake with nutrient-dense foods.',
      });
    } else if (bmi >= 30) {
      tips.push({
        type: 'nutrition',
        severity: 'warning',
        title: 'Weight Management',
        message: `Your BMI is ${bmi.toFixed(1)} (Obese). Maintain a balanced diet.`,
        action: 'Focus on portion control and increase physical activity.',
      });
    }
  }

  return tips;
};

// Calculate risk level using point system
const calculateDetailedRiskScore = (userData) => {
  let totalScore = 0;
  const breakdown = {};

  if (!userData) {
    return { riskLevel: 'Low', score: 0, breakdown: {} };
  }

  // 1. BMI Risk
  if (typeof userData.weight === 'number' && typeof userData.height === 'number' && userData.weight > 0 && userData.height > 0) {
    const heightInMeters = userData.height / 100;
    const bmi = userData.weight / (heightInMeters * heightInMeters);

    if (bmi < 18.5 || bmi >= 30) {
      breakdown.bmi = { status: 'Abnormal', points: 2, value: bmi.toFixed(1) };
      totalScore += 2;
    } else if (bmi >= 25 && bmi < 30) {
      breakdown.bmi = { status: 'Moderate', points: 1, value: bmi.toFixed(1) };
      totalScore += 1;
    } else {
      breakdown.bmi = { status: 'Normal', points: 0, value: bmi.toFixed(1) };
    }
  }

  // 2. Sleep Risk
  if (typeof userData.sleepHours === 'number') {
    if (userData.sleepHours >= 7 && userData.sleepHours <= 9) {
      breakdown.sleep = { status: 'Normal', points: 0, value: userData.sleepHours };
    } else if ((userData.sleepHours >= 5 && userData.sleepHours < 7) || (userData.sleepHours > 9 && userData.sleepHours <= 11)) {
      breakdown.sleep = { status: 'Moderate', points: 1, value: userData.sleepHours };
      totalScore += 1;
    } else {
      breakdown.sleep = { status: 'Abnormal', points: 2, value: userData.sleepHours };
      totalScore += 2;
    }
  }

  // 3. Heart Rate Risk
  if (typeof userData.heartRate === 'number') {
    if (userData.heartRate >= 60 && userData.heartRate <= 100) {
      breakdown.heartRate = { status: 'Normal', points: 0, value: userData.heartRate };
    } else if ((userData.heartRate >= 50 && userData.heartRate < 60) || (userData.heartRate > 100 && userData.heartRate <= 110)) {
      breakdown.heartRate = { status: 'Moderate', points: 1, value: userData.heartRate };
      totalScore += 1;
    } else {
      breakdown.heartRate = { status: 'Abnormal', points: 2, value: userData.heartRate };
      totalScore += 2;
    }
  }

  // 4. Stress Level Risk (0-100 scale)
  if (typeof userData.stressLevel === 'number') {
    if (userData.stressLevel <= 30) {
      breakdown.stress = { status: 'Normal', points: 0, value: userData.stressLevel };
    } else if (userData.stressLevel >= 31 && userData.stressLevel <= 60) {
      breakdown.stress = { status: 'Moderate', points: 1, value: userData.stressLevel };
      totalScore += 1;
    } else {
      breakdown.stress = { status: 'Abnormal', points: 2, value: userData.stressLevel };
      totalScore += 2;
    }
  }

  // 5. SpO2 (Blood Oxygen) Risk
  if (typeof userData.bloodOxygenLevel === 'number') {
    if (userData.bloodOxygenLevel >= 95 && userData.bloodOxygenLevel <= 100) {
      breakdown.spo2 = { status: 'Normal', points: 0, value: userData.bloodOxygenLevel };
    } else if (userData.bloodOxygenLevel >= 90 && userData.bloodOxygenLevel <= 94) {
      breakdown.spo2 = { status: 'Moderate', points: 1, value: userData.bloodOxygenLevel };
      totalScore += 1;
    } else {
      breakdown.spo2 = { status: 'Abnormal', points: 2, value: userData.bloodOxygenLevel };
      totalScore += 2;
    }
  }

  // 6. Temperature Risk
  if (typeof userData.bodyTemperature === 'number') {
    const temp = userData.bodyTemperature;
    let tempStatus = 'Abnormal';
    let tempPoints = 2;

    // Auto-detect Fahrenheit (85-110) vs Celsius (30-44)
    if (temp >= 85 && temp <= 110) {
      // Fahrenheit
      if (temp >= 97 && temp <= 99.5) {
        tempStatus = 'Normal';
        tempPoints = 0;
      } else if (temp >= 99.6 && temp <= 100.4) {
        tempStatus = 'Moderate';
        tempPoints = 1;
      }
    } else {
      // Celsius
      if (temp >= 36.5 && temp <= 37.5) {
        tempStatus = 'Normal';
        tempPoints = 0;
      } else if (temp >= 37.6 && temp <= 38) {
        tempStatus = 'Moderate';
        tempPoints = 1;
      }
    }

    breakdown.temperature = { status: tempStatus, points: tempPoints, value: temp };
    totalScore += tempPoints;
  }

  // 7. Respiratory Rate Risk (breaths/min)
  if (typeof userData.respiratoryRate === 'number') {
    if (userData.respiratoryRate >= 12 && userData.respiratoryRate <= 20) {
      breakdown.respiratory = { status: 'Normal', points: 0, value: userData.respiratoryRate };
    } else if ((userData.respiratoryRate >= 10 && userData.respiratoryRate <= 11) || (userData.respiratoryRate >= 21 && userData.respiratoryRate <= 24)) {
      breakdown.respiratory = { status: 'Moderate', points: 1, value: userData.respiratoryRate };
      totalScore += 1;
    } else {
      breakdown.respiratory = { status: 'Abnormal', points: 2, value: userData.respiratoryRate };
      totalScore += 2;
    }
  }

  // Determine risk category
  let riskLevel = 'Low';
  let riskColor = '#27ae60';

  if (totalScore >= 11) {
    riskLevel = 'Critical';
    riskColor = '#c0392b';
  } else if (totalScore >= 7) {
    riskLevel = 'High';
    riskColor = '#e74c3c';
  } else if (totalScore >= 3) {
    riskLevel = 'Medium';
    riskColor = '#f39c12';
  }

  return {
    riskLevel,
    riskColor,
    score: totalScore,
    maxScore: 14,
    percentage: Math.round((totalScore / 14) * 100),
    breakdown,
  };
};

const fetchDirectHeartRate = async (accessToken, daysAgo = 0, cachedDataSources = null) => {
  const startMillis = getStartOfDayMillis(daysAgo);
  const endMillis = getWindowEndMillis(daysAgo);
  const startNs = `${startMillis}000000`;
  const endNs = `${endMillis}000000`;

  let dataSources = Array.isArray(cachedDataSources) ? cachedDataSources : [];
  if (!dataSources.length) {
    const sourceResponse = await googleFitApiRequest(accessToken, '/fitness/v1/users/me/dataSources');
    if (!sourceResponse.ok) {
      return null;
    }
    const sourcePayload = await sourceResponse.json().catch(() => ({}));
    dataSources = Array.isArray(sourcePayload?.dataSource) ? sourcePayload.dataSource : [];
  }

  const heartSources = dataSources.filter(
    (source) => source?.dataType?.name === 'com.google.heart_rate.bpm'
  );

  if (!heartSources.length) {
    return null;
  }

  const samples = [];

  for (const source of heartSources) {
    const sourceId = encodeURIComponent(source.dataStreamId);
    const datasetResponse = await googleFitApiRequest(
      accessToken,
      `/fitness/v1/users/me/dataSources/${sourceId}/datasets/${startNs}-${endNs}`
    );

    if (!datasetResponse.ok) {
      continue;
    }

    const datasetPayload = await datasetResponse.json().catch(() => ({}));
    for (const point of datasetPayload?.point || []) {
      const value = parseAggregateValue(point);
      if (value > 0) samples.push(value);
    }
  }

  if (!samples.length) {
    return null;
  }

  return Math.round(samples.reduce((sum, current) => sum + current, 0) / samples.length);
};

const fetchGoogleFitDataSources = async (accessToken) => {
  const response = await googleFitApiRequest(accessToken, '/fitness/v1/users/me/dataSources');

  if (!response.ok) return [];

  const payload = await response.json().catch(() => ({}));
  return Array.isArray(payload?.dataSource) ? payload.dataSource : [];
};

const getNumericValue = (valueObj) => {
  if (!valueObj || typeof valueObj !== 'object') return null;
  if (typeof valueObj.fpVal === 'number') return valueObj.fpVal;
  if (typeof valueObj.intVal === 'number') return valueObj.intVal;
  if (Array.isArray(valueObj.mapVal)) {
    for (const mapItem of valueObj.mapVal) {
      const nested = getNumericValue(mapItem?.value);
      if (typeof nested === 'number') return nested;
    }
  }
  return null;
};

const collectNumericValues = (valueObj, out = []) => {
  if (!valueObj || typeof valueObj !== 'object') return out;
  if (typeof valueObj.fpVal === 'number') out.push(valueObj.fpVal);
  if (typeof valueObj.intVal === 'number') out.push(valueObj.intVal);

  if (Array.isArray(valueObj.mapVal)) {
    for (const mapItem of valueObj.mapVal) {
      collectNumericValues(mapItem?.value, out);
    }
  }

  return out;
};

const isMatchingDataType = (candidate, expected) => {
  if (!candidate || !expected) return false;
  const normalizedCandidate = String(candidate).toLowerCase();
  const normalizedExpected = String(expected).toLowerCase();
  return (
    normalizedCandidate === normalizedExpected ||
    normalizedCandidate.startsWith(`${normalizedExpected}.`) ||
    normalizedCandidate.includes(normalizedExpected)
  );
};

const getPointTimeComparable = (point) => {
  const raw = point?.endTimeNanos ?? point?.startTimeNanos ?? '0';
  const value = String(raw);
  return /^\d+$/.test(value) ? value : '0';
};

const isPointLater = (candidate, current) => {
  const a = getPointTimeComparable(candidate);
  const b = getPointTimeComparable(current);
  if (a.length !== b.length) return a.length > b.length;
  return a > b;
};

const fetchPointsForDataSource = async (accessToken, dataStreamId, startNs, endNs) => {
  const sourceId = encodeURIComponent(dataStreamId);
  const response = await googleFitApiRequest(
    accessToken,
    `/fitness/v1/users/me/dataSources/${sourceId}/datasets/${startNs}-${endNs}`
  );

  if (!response.ok) return [];
  const payload = await response.json().catch(() => ({}));
  return Array.isArray(payload?.point) ? payload.point : [];
};

const fetchLatestPointForDataType = async (accessToken, dataSources, dataTypeName, daysAgo = 0) => {
  const startMillis = getStartOfDayMillis(daysAgo);
  const endMillis = getWindowEndMillis(daysAgo);
  const startNs = `${startMillis}000000`;
  const endNs = `${endMillis}000000`;

  const sources = dataSources.filter((source) => isMatchingDataType(source?.dataType?.name, dataTypeName));
  if (!sources.length) return null;

  let latestPoint = null;

  for (const source of sources) {
    const points = await fetchPointsForDataSource(accessToken, source.dataStreamId, startNs, endNs);
    for (const point of points) {
      if (!latestPoint || isPointLater(point, latestPoint)) {
        latestPoint = point;
      }
    }
  }

  return latestPoint;
};

const fetchLatestPointForDataTypeInRange = async (accessToken, dataSources, dataTypeName, maxDaysLookback = 30) => {
  const startMillis = getStartOfDayMillis(maxDaysLookback);
  const endMillis = getWindowEndMillis(0);
  const startNs = `${startMillis}000000`;
  const endNs = `${endMillis}000000`;

  const sources = dataSources.filter((source) => isMatchingDataType(source?.dataType?.name, dataTypeName));
  if (!sources.length) return null;

  let latestPoint = null;

  for (const source of sources) {
    const points = await fetchPointsForDataSource(accessToken, source.dataStreamId, startNs, endNs);
    for (const point of points) {
      if (!latestPoint || isPointLater(point, latestPoint)) {
        latestPoint = point;
      }
    }
  }

  return latestPoint;
};

const fetchLatestNumericMetric = async (accessToken, dataSources, dataTypeName, daysAgo = 0) => {
  const latestPoint = await fetchLatestPointForDataType(accessToken, dataSources, dataTypeName, daysAgo);
  if (!latestPoint) return null;

  for (const valueObj of latestPoint.value || []) {
    const numericCandidates = collectNumericValues(valueObj);
    if (numericCandidates.length) return numericCandidates[0];
  }

  return null;
};

const fetchLatestNumericMetricWithinDays = async (accessToken, dataSources, dataTypeName, maxDaysLookback = 30) => {
  const latestPoint = await fetchLatestPointForDataTypeInRange(accessToken, dataSources, dataTypeName, maxDaysLookback);
  if (!latestPoint) return null;

  for (const valueObj of latestPoint.value || []) {
    const numericCandidates = collectNumericValues(valueObj);
    if (numericCandidates.length) {
      return numericCandidates[0];
    }
  }

  return null;
};

const fetchAggregateNumericMetric = async (accessToken, dataTypeName, daysAgo = 0) => {
  const windowStart = getStartOfDayMillis(daysAgo);
  const windowEnd = getWindowEndMillis(daysAgo);

  const body = {
    aggregateBy: [{ dataTypeName }],
    bucketByTime: { durationMillis: 24 * 60 * 60 * 1000 },
    startTimeMillis: windowStart,
    endTimeMillis: windowEnd,
  };

  const response = await googleFitApiRequest(accessToken, '/fitness/v1/users/me/dataset:aggregate', {
    method: 'POST',
    body,
  });

  if (!response.ok) return null;

  const payload = await response.json().catch(() => ({}));
  const buckets = Array.isArray(payload?.bucket) ? payload.bucket : [];
  let latestPoint = null;

  for (const bucket of buckets) {
    for (const dataset of bucket.dataset || []) {
      for (const point of dataset.point || []) {
        if (!latestPoint || isPointLater(point, latestPoint)) {
          latestPoint = point;
        }
      }
    }
  }

  if (!latestPoint) return null;

  for (const valueObj of latestPoint.value || []) {
    const numericCandidates = collectNumericValues(valueObj);
    if (numericCandidates.length) return numericCandidates[0];
  }

  return null;
};

const fetchAggregateNumericMetricWithinDays = async (accessToken, dataTypeName, maxDaysLookback = 30) => {
  for (let day = 0; day <= maxDaysLookback; day += 1) {
    const value = await fetchAggregateNumericMetric(accessToken, dataTypeName, day);
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
  }
  return null;
};

const fetchSummedMetricForDataType = async (accessToken, dataSources, dataTypeName, daysAgo = 0) => {
  const startMillis = getStartOfDayMillis(daysAgo);
  const endMillis = getWindowEndMillis(daysAgo);
  const startNs = `${startMillis}000000`;
  const endNs = `${endMillis}000000`;

  const sources = dataSources.filter((source) => source?.dataType?.name === dataTypeName);
  if (!sources.length) return null;

  let total = 0;
  let seen = false;

  for (const source of sources) {
    const points = await fetchPointsForDataSource(accessToken, source.dataStreamId, startNs, endNs);
    for (const point of points) {
      const value = parseAggregateValue(point);
      if (typeof value === 'number' && value > 0) {
        total += value;
        seen = true;
      }
    }
  }

  return seen ? total : null;
};

const fetchLatestBloodPressure = async (accessToken, dataSources, daysAgo = 0) => {
  const point = await fetchLatestPointForDataType(accessToken, dataSources, 'com.google.blood_pressure', daysAgo);
  if (!point) return null;

  const numbers = (point.value || [])
    .map((valueObj) => getNumericValue(valueObj))
    .filter((value) => typeof value === 'number');

  if (numbers.length < 2) return null;

  const systolic = Math.round(numbers[0]);
  const diastolic = Math.round(numbers[1]);
  if (systolic <= 0 || diastolic <= 0) return null;

  return { systolic, diastolic };
};

const fetchLatestBloodPressureWithinDays = async (accessToken, dataSources, maxDaysLookback = 30) => {
  const point = await fetchLatestPointForDataTypeInRange(accessToken, dataSources, 'com.google.blood_pressure', maxDaysLookback);
  if (!point) return null;

  const numbers = (point.value || [])
    .map((valueObj) => getNumericValue(valueObj))
    .filter((value) => typeof value === 'number');

  if (numbers.length < 2) return null;

  const systolic = Math.round(numbers[0]);
  const diastolic = Math.round(numbers[1]);
  if (systolic <= 0 || diastolic <= 0) return null;

  return { systolic, diastolic };
};

const fetchLatestSleepWithinDays = async (accessToken, maxDaysLookback = 7) => {
  for (let day = 0; day <= maxDaysLookback; day += 1) {
    const sleepHours = await fetchSleepFromSessions(accessToken, day);
    if (typeof sleepHours === 'number' && sleepHours > 0 && sleepHours <= 16) {
      return sleepHours;
    }
  }
  return null;
};

const fetchLatestHeartRateWithinDays = async (accessToken, dataSources, maxDaysLookback = 30) => {
  const latestPoint = await fetchLatestPointForDataTypeInRange(accessToken, dataSources, 'com.google.heart_rate.bpm', maxDaysLookback);
  if (latestPoint) {
    for (const valueObj of latestPoint.value || []) {
      const numericCandidates = collectNumericValues(valueObj);
      const candidate = numericCandidates.find((value) => typeof value === 'number' && value > 0);
      if (typeof candidate === 'number') {
        return Math.round(candidate);
      }
    }
  }

  // Fallback for accounts where range parsing doesn't return expected points.
  for (let day = 0; day <= Math.min(maxDaysLookback, 7); day += 1) {
    const value = await fetchDirectHeartRate(accessToken, day, dataSources);
    if (typeof value === 'number' && value > 0) {
      return Math.round(value);
    }
  }

  return null;
};

const fetchRecentExerciseMinutes = async (accessToken, dataSources, maxDaysLookback = 7) => {
  for (let day = 0; day <= maxDaysLookback; day += 1) {
    const activeMinutes = await fetchSummedMetricForDataType(accessToken, dataSources, 'com.google.active_minutes', day);
    if (typeof activeMinutes === 'number' && activeMinutes > 0) {
      return Math.round(activeMinutes);
    }
  }
  return null;
};

const fetchGoogleFitVitalsSnapshot = async (accessToken, dataSources, maxDaysLookback = 30) => {
  if (!Array.isArray(dataSources) || !dataSources.length) {
    return {
      heartRate: null,
      sleep: null,
      weight: null,
      height: null,
      bloodPressure: null,
      bodyTemperature: null,
      temperatureUnit: null,
      bloodOxygenLevel: null,
      respiratoryRate: null,
      bloodSugar: null,
      exerciseMinutes: null,
    };
  }

  const [
    heartRateResult,
    sleepResult,
    weightResult,
    heightResult,
    bloodPressureResult,
    bodyTempResult,
    spo2Result,
    respiratoryResult,
    bloodSugarResult,
    exerciseResult,
  ] = await Promise.allSettled([
    fetchLatestHeartRateWithinDays(accessToken, dataSources, maxDaysLookback),
    fetchLatestSleepWithinDays(accessToken, Math.min(maxDaysLookback, 7)),
    fetchLatestNumericMetricWithinDays(accessToken, dataSources, 'com.google.weight', maxDaysLookback),
    fetchLatestNumericMetricWithinDays(accessToken, dataSources, 'com.google.height', maxDaysLookback),
    fetchLatestBloodPressureWithinDays(accessToken, dataSources, maxDaysLookback),
    fetchLatestNumericMetricWithinDays(accessToken, dataSources, 'com.google.body.temperature', maxDaysLookback),
    fetchLatestNumericMetricWithinDays(accessToken, dataSources, 'com.google.oxygen_saturation', maxDaysLookback),
    fetchLatestNumericMetricWithinDays(accessToken, dataSources, 'com.google.respiratory_rate', maxDaysLookback),
    fetchLatestNumericMetricWithinDays(accessToken, dataSources, 'com.google.blood_glucose', maxDaysLookback),
    fetchRecentExerciseMinutes(accessToken, dataSources, Math.min(maxDaysLookback, 7)),
  ]);

  const rawHeartRate = heartRateResult.status === 'fulfilled' ? heartRateResult.value : null;
  const rawSleep = sleepResult.status === 'fulfilled' ? sleepResult.value : null;
  const rawWeight = weightResult.status === 'fulfilled' ? weightResult.value : null;
  let rawHeight = heightResult.status === 'fulfilled' ? heightResult.value : null;
  const rawBloodPressure = bloodPressureResult.status === 'fulfilled' ? bloodPressureResult.value : null;
  const rawBodyTemp = bodyTempResult.status === 'fulfilled' ? bodyTempResult.value : null;
  let rawSpo2 = spo2Result.status === 'fulfilled' ? spo2Result.value : null;
  let rawRespiratory = respiratoryResult.status === 'fulfilled' ? respiratoryResult.value : null;
  let rawBloodSugar = bloodSugarResult.status === 'fulfilled' ? bloodSugarResult.value : null;
  const rawExerciseMinutes = exerciseResult.status === 'fulfilled' ? exerciseResult.value : null;

  if (typeof rawHeight === 'number' && rawHeight > 0 && rawHeight < 3.5) {
    rawHeight = Math.round(rawHeight * 100);
  }

  if (typeof rawSpo2 === 'number' && rawSpo2 > 0 && rawSpo2 <= 1) {
    rawSpo2 = Math.round(rawSpo2 * 100);
  }
  if (typeof rawSpo2 === 'number' && (rawSpo2 < 60 || rawSpo2 > 100)) {
    rawSpo2 = null;
  }

  if (typeof rawRespiratory === 'number' && (rawRespiratory < 4 || rawRespiratory > 60)) {
    rawRespiratory = null;
  }

  // Google Fit may provide blood glucose in mmol/L; convert to mg/dL for app consistency.
  if (typeof rawBloodSugar === 'number' && rawBloodSugar > 0 && rawBloodSugar <= 30) {
    rawBloodSugar = Math.round(rawBloodSugar * 18);
  }
  if (typeof rawBloodSugar === 'number' && (rawBloodSugar < 40 || rawBloodSugar > 600)) {
    rawBloodSugar = null;
  }

  return {
    heartRate: typeof rawHeartRate === 'number' ? Math.round(rawHeartRate) : null,
    sleep: typeof rawSleep === 'number' ? Math.round(rawSleep * 10) / 10 : null,
    weight: typeof rawWeight === 'number' ? Math.round(rawWeight * 10) / 10 : null,
    height: typeof rawHeight === 'number' ? Math.round(rawHeight) : null,
    bloodPressure: rawBloodPressure,
    bodyTemperature: typeof rawBodyTemp === 'number' ? Math.round(rawBodyTemp * 10) / 10 : null,
    temperatureUnit: typeof rawBodyTemp === 'number' ? 'C' : null,
    bloodOxygenLevel: typeof rawSpo2 === 'number' ? Math.round(rawSpo2) : null,
    respiratoryRate: typeof rawRespiratory === 'number' ? Math.round(rawRespiratory) : null,
    bloodSugar: typeof rawBloodSugar === 'number' ? Math.round(rawBloodSugar) : null,
    exerciseMinutes: typeof rawExerciseMinutes === 'number' ? rawExerciseMinutes : null,
  };
};

const fetchSleepFromSessions = async (accessToken, daysAgo = 0) => {
  const startMillis = getStartOfDayMillis(daysAgo);
  const endMillis = getWindowEndMillis(daysAgo);

  const response = await googleFitApiRequest(
    accessToken,
    `/fitness/v1/users/me/sessions?startTime=${encodeURIComponent(new Date(startMillis).toISOString())}&endTime=${encodeURIComponent(new Date(endMillis).toISOString())}`
  );

  if (!response.ok) {
    return null;
  }

  const payload = await response.json().catch(() => ({}));
  const sessions = Array.isArray(payload?.session) ? payload.session : [];

  let totalHours = 0;
  for (const session of sessions) {
    const activityType = Number(session?.activityType);
    const isSleepSession = activityType === 72 || /sleep/i.test(session?.name || '');
    if (!isSleepSession) continue;

    const rawStart = session?.startTimeMillis ?? session?.startTime;
    const rawEnd = session?.endTimeMillis ?? session?.endTime;
    const sessionStart = Number.isFinite(Number(rawStart)) ? Number(rawStart) : Date.parse(rawStart || '');
    const sessionEnd = Number.isFinite(Number(rawEnd)) ? Number(rawEnd) : Date.parse(rawEnd || '');

    if (!Number.isFinite(sessionStart) || !Number.isFinite(sessionEnd) || sessionEnd <= sessionStart) {
      continue;
    }

    totalHours += (sessionEnd - sessionStart) / (1000 * 60 * 60);
  }

  if (totalHours <= 0) {
    return null;
  }

  return Math.round(totalHours * 10) / 10;
};

const fetchGoogleFitSummary = async (accessToken, daysAgo = 0, options = {}) => {
  const {
    includeVitals = true,
    includeSlowFallbacks = true,
    dataSources: cachedDataSources = null,
  } = options;

  const windowStart = getStartOfDayMillis(daysAgo);
  const windowEnd = getWindowEndMillis(daysAgo);

  const body = {
    aggregateBy: [
      { dataTypeName: 'com.google.step_count.delta' },
      { dataTypeName: 'com.google.heart_rate.bpm' },
      { dataTypeName: 'com.google.calories.expended' },
    ],
    bucketByTime: { durationMillis: 24 * 60 * 60 * 1000 },
    startTimeMillis: windowStart,
    endTimeMillis: windowEnd,
  };

  const response = await googleFitApiRequest(accessToken, '/fitness/v1/users/me/dataset:aggregate', {
    method: 'POST',
    body,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    let reason = payload?.error?.message || 'Google Fit API request failed';
    
    // Provide more helpful error messages for common issues
    if (response.status === 403) {
      reason = 'Permission denied. Please ensure you granted permission to access fitness data when you tapped "Sync Device".';
    } else if (response.status === 401) {
      reason = 'Authentication failed. Please sign in again and re-authorize Google Fit access.';
    }
    
    throw new Error(reason);
  }

  const payload = await response.json();
  const buckets = payload?.bucket || [];

  let steps = 0;
  let calories = 0;
  const heartSamples = [];
  let sleepDuration = 0;

  for (const bucket of buckets) {
    for (const dataset of bucket.dataset || []) {
      const source = dataset.dataSourceId || '';
      if (source.includes('com.google.step_count.delta')) {
        steps += aggregateDataSet(dataset);
      }
      if (source.includes('com.google.calories.expended')) {
        calories += aggregateDataSet(dataset);
      }
      if (source.includes('com.google.heart_rate.bpm')) {
        for (const point of dataset.point || []) {
          const value = parseAggregateValue(point);
          if (value > 0) heartSamples.push(value);
        }
      }
      if (source.includes('com.google.sleep.segment')) {
        // Sleep is stored as segments with start and end times in nanoseconds
        for (const point of dataset.point || []) {
          const startNs = point?.startTimeNanos;
          const endNs = point?.endTimeNanos;
          if (startNs && endNs) {
            const durationMs = (endNs - startNs) / 1000000; // Convert nanoseconds to milliseconds
            sleepDuration += durationMs / (1000 * 60 * 60); // Convert to hours
          }
        }
      }
    }
  }

  const avgHeartRate = heartSamples.length
    ? Math.round(heartSamples.reduce((sum, item) => sum + item, 0) / heartSamples.length)
    : null;

  let resolvedHeartRate = avgHeartRate;
  if (includeSlowFallbacks && resolvedHeartRate === null) {
    resolvedHeartRate = await fetchDirectHeartRate(accessToken, daysAgo, cachedDataSources);
  }

  let resolvedSleep = sleepDuration > 0 ? Math.round(sleepDuration * 10) / 10 : null;
  if (includeSlowFallbacks && resolvedSleep === null) {
    resolvedSleep = await fetchSleepFromSessions(accessToken, daysAgo);
  }

  if (typeof resolvedSleep === 'number' && (resolvedSleep <= 0 || resolvedSleep > 16)) {
    resolvedSleep = null;
  }

  let vitals = {
    weight: null,
    height: null,
    bloodPressure: null,
    bodyTemperature: null,
    temperatureUnit: null,
    bloodOxygenLevel: null,
    respiratoryRate: null,
    bloodSugar: null,
    exerciseMinutes: null,
  };

  if (includeVitals) {
    const dataSources = Array.isArray(cachedDataSources) && cachedDataSources.length
      ? cachedDataSources
      : await fetchGoogleFitDataSources(accessToken);
    vitals = await fetchGoogleFitVitalsSnapshot(accessToken, dataSources, 30);
  }

  return {
    steps: Math.round(steps),
    calories: Math.round(calories),
    heartRate: resolvedHeartRate,
    sleep: resolvedSleep,
    weight: vitals.weight,
    height: vitals.height,
    bloodPressure: vitals.bloodPressure,
    bodyTemperature: vitals.bodyTemperature,
    temperatureUnit: vitals.temperatureUnit,
    bloodOxygenLevel: vitals.bloodOxygenLevel,
    respiratoryRate: vitals.respiratoryRate,
    bloodSugar: vitals.bloodSugar,
    exerciseMinutes: vitals.exerciseMinutes,
  };
};

const hasFitData = (summary) => {
  return (
    summary.steps > 0 ||
    summary.calories > 0 ||
    summary.heartRate !== null ||
    summary.sleep !== null ||
    summary.weight !== null ||
    summary.height !== null ||
    summary.exerciseMinutes !== null ||
    summary.bodyTemperature !== null ||
    summary.bloodOxygenLevel !== null ||
    summary.respiratoryRate !== null ||
    summary.bloodSugar !== null ||
    (summary.bloodPressure && (summary.bloodPressure.systolic || summary.bloodPressure.diastolic))
  );
};

const hasBloodPressureData = (bloodPressure) => {
  return Boolean(
    bloodPressure &&
      ((typeof bloodPressure.systolic === 'number' && bloodPressure.systolic > 0) ||
        (typeof bloodPressure.diastolic === 'number' && bloodPressure.diastolic > 0))
  );
};

const mergeGoogleFitSummaries = (primary, fallback) => {
  const base = primary || {};
  const older = fallback || {};

  return {
    steps: (typeof base.steps === 'number' && base.steps > 0) ? base.steps : older.steps,
    calories: (typeof base.calories === 'number' && base.calories > 0) ? base.calories : older.calories,
    heartRate: base.heartRate ?? older.heartRate,
    sleep: base.sleep ?? older.sleep,
    weight: base.weight ?? older.weight,
    height: base.height ?? older.height,
    bloodPressure: hasBloodPressureData(base.bloodPressure) ? base.bloodPressure : older.bloodPressure,
    bodyTemperature: base.bodyTemperature ?? older.bodyTemperature,
    temperatureUnit: base.temperatureUnit ?? older.temperatureUnit,
    bloodOxygenLevel: base.bloodOxygenLevel ?? older.bloodOxygenLevel,
    respiratoryRate: base.respiratoryRate ?? older.respiratoryRate,
    bloodSugar: base.bloodSugar ?? older.bloodSugar,
    exerciseMinutes: base.exerciseMinutes ?? older.exerciseMinutes,
  };
};

const countSummarySignals = (summary) => {
  if (!summary) return 0;

  let score = 0;
  if (typeof summary.steps === 'number' && summary.steps > 0) score += 1;
  if (typeof summary.calories === 'number' && summary.calories > 0) score += 1;
  if (summary.heartRate !== null && summary.heartRate !== undefined) score += 1;
  if (summary.sleep !== null && summary.sleep !== undefined) score += 1;
  if (summary.weight !== null && summary.weight !== undefined) score += 1;
  if (summary.height !== null && summary.height !== undefined) score += 1;
  if (summary.bodyTemperature !== null && summary.bodyTemperature !== undefined) score += 1;
  if (summary.bloodOxygenLevel !== null && summary.bloodOxygenLevel !== undefined) score += 1;
  if (summary.respiratoryRate !== null && summary.respiratoryRate !== undefined) score += 1;
  if (summary.bloodSugar !== null && summary.bloodSugar !== undefined) score += 1;
  if (summary.exerciseMinutes !== null && summary.exerciseMinutes !== undefined) score += 1;
  if (hasBloodPressureData(summary.bloodPressure)) score += 1;

  return score;
};

const parseMetricFromNotes = (notes, key) => {
  if (!notes || typeof notes !== 'string') return null;
  if (key === 'steps') {
    const match = notes.match(/Steps:\s*(\d+)/i);
    return match ? Number(match[1]) : null;
  }
  if (key === 'calories') {
    const match = notes.match(/Calories:\s*(\d+)/i);
    return match ? Number(match[1]) : null;
  }
  return null;
};

const latestValue = (records, picker) => {
  for (const record of records) {
    const value = picker(record);
    if (value !== null && value !== undefined) return value;
  }
  return null;
};

const deriveStatsFromHistory = (records = []) => {
  const steps = latestValue(records, (r) => (typeof r.steps === 'number' ? r.steps : parseMetricFromNotes(r.notes, 'steps')));
  const calories = latestValue(records, (r) => (typeof r.calories === 'number' ? r.calories : parseMetricFromNotes(r.notes, 'calories')));
  const heartRate = latestValue(records, (r) => (typeof r.heartRate === 'number' ? r.heartRate : null));
  const sleep = latestValue(records, (r) => (typeof r.sleepHours === 'number' ? r.sleepHours : null));
  const latestWeight = latestValue(records, (r) => (typeof r.weight === 'number' ? r.weight : null));
  const latestHeight = latestValue(records, (r) => (typeof r.height === 'number' ? r.height : null));

  return {
    ...DEFAULT_STATS,
    steps,
    calories,
    heartRate,
    sleep,
    bmi: calculateBMI(latestWeight, latestHeight),
  };
};

const ICONS = {
  steps: (
    <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#eaf3ff"/><path d="M8.5 15.5a2 2 0 1 1 4 0m-4 0a2 2 0 1 0 4 0m-4 0V10a4 4 0 1 1 8 0v5.5m-8 0h8" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
  ),
  heart: (
    <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#ffeaea"/><path d="M12 19s-7-4.35-7-8.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 7 4.5C19 14.65 12 19 12 19Z" stroke="#e74c3c" strokeWidth="1.5" strokeLinejoin="round"/></svg>
  ),
  calories: (
    <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#fff5e6"/><path d="M12 17a5 5 0 1 1 0-10v10Z" fill="#ff9800"/><path d="M12 7v10" stroke="#ff9800" strokeWidth="1.5" strokeLinecap="round"/></svg>
  ),
  sleep: (
    <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#eaf6ff"/><path d="M16 15a4 4 0 1 1-8 0c0-2.21 1.79-4 4-4s4 1.79 4 4Z" fill="#3b82f6"/></svg>
  ),
  bmi: (
    <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#eaffea"/><rect x="8" y="8" width="8" height="8" rx="2" fill="#27ae60"/></svg>
  ),
  risk: (
    <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#fff7e6"/><path d="M12 8v4" stroke="#e67e22" strokeWidth="1.5" strokeLinecap="round"/><circle cx="12" cy="16" r="1" fill="#e67e22"/></svg>
  ),
  alert: (
    <svg width="20" height="20" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#ffeaea"/><path d="M12 8v4" stroke="#e74c3c" strokeWidth="1.5" strokeLinecap="round"/><circle cx="12" cy="16" r="1" fill="#e74c3c"/></svg>
  ),
  activity: (
    <svg width="20" height="20" fill="none" viewBox="0 0 24 24"><rect x="4" y="16" width="2" height="4" rx="1" fill="#27ae60"/><rect x="8" y="12" width="2" height="8" rx="1" fill="#27ae60"/><rect x="12" y="8" width="2" height="12" rx="1" fill="#27ae60"/><rect x="16" y="14" width="2" height="6" rx="1" fill="#27ae60"/></svg>
  ),
  profile: (
    <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#f3f4f6"/><path d="M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-2.67 0-8 1.34-8 4v1h16v-1c0-2.66-5.33-4-8-4Z" fill="#7b8794"/></svg>
  ),
  info: (
    <svg width="22" height="22" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#fffbe6"/><path d="M12 8v4" stroke="#f7b731" strokeWidth="1.5" strokeLinecap="round"/><circle cx="12" cy="16" r="1" fill="#f7b731"/></svg>
  ),
};

const calculateBMIValue = (weight, height) => {
  if (!weight || !height) return null;
  const heightInMeters = height / 100;
  return Math.round((weight / (heightInMeters * heightInMeters)) * 10) / 10;
};

const getBMICategory = (bmiValue) => {
  if (!bmiValue) return null;
  if (bmiValue < 18.5) return 'Underweight';
  if (bmiValue < 25) return 'Normal';
  if (bmiValue < 30) return 'Overweight';
  return 'Obese';
};

const calculateBMI = (weight, height) => {
  if (!weight || !height) return null;
  const heightInMeters = height / 100;
  const bmi = weight / (heightInMeters * heightInMeters);
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
};

// Multi-factor risk calculation
const calculateRiskLevel = (stats, user, presetLevel = null) => {
  // If a preset level is provided (1, 2, or 3), use that directly
  if (presetLevel && [1, 2, 3].includes(presetLevel)) {
    let category = 'Low';
    let color = '#27ae60';
    
    if (presetLevel === 2) {
      category = 'Medium';
      color = '#f39c12';
    } else if (presetLevel === 3) {
      category = 'High';
      color = '#e74c3c';
    }
    
    return {
      score: presetLevel,
      category,
      color,
      factors: [{ name: 'Manual Risk Level', value: `Level ${presetLevel}`, risk: 0 }],
      isPreset: true
    };
  }

  // Otherwise, calculate from health factors
  let riskScore = 0;
  const factors = [];

  // Factor 1: BMI
  if (stats.bmiValue) {
    if (stats.bmiValue < 18.5) {
      riskScore += 3;
      factors.push({ name: 'BMI (Underweight)', value: stats.bmiValue, risk: 3 });
    } else if (stats.bmiValue >= 25 && stats.bmiValue < 30) {
      riskScore += 3;
      factors.push({ name: 'BMI (Overweight)', value: stats.bmiValue, risk: 3 });
    } else if (stats.bmiValue >= 30) {
      riskScore += 5;
      factors.push({ name: 'BMI (Obese)', value: stats.bmiValue, risk: 5 });
    } else {
      factors.push({ name: 'BMI (Normal)', value: stats.bmiValue, risk: 0 });
    }
  }

  // Factor 2: Sleep Hours
  if (stats.sleep !== null) {
    let sleepStatus = 'Abnormal';
    let sleepPoints = 2;
    
    if (stats.sleep >= 7 && stats.sleep <= 9) {
      sleepStatus = 'Normal';
      sleepPoints = 0;
    } else if ((stats.sleep >= 5 && stats.sleep < 7) || (stats.sleep > 9 && stats.sleep <= 11)) {
      sleepStatus = 'Moderate';
      sleepPoints = 1;
    }
    
    riskScore += sleepPoints;
    factors.push({ name: `Sleep (${sleepStatus})`, value: stats.sleep, risk: sleepPoints });
  }

  // Factor 3: Heart Rate
  if (stats.heartRate !== null) {
    let hrStatus = 'Abnormal';
    let hrPoints = 2;
    
    if (stats.heartRate >= 60 && stats.heartRate <= 100) {
      hrStatus = 'Normal';
      hrPoints = 0;
    } else if ((stats.heartRate >= 50 && stats.heartRate < 60) || (stats.heartRate > 100 && stats.heartRate <= 110)) {
      hrStatus = 'Moderate';
      hrPoints = 1;
    }
    
    riskScore += hrPoints;
    factors.push({ name: `Heart Rate (${hrStatus})`, value: stats.heartRate, risk: hrPoints });
  }

  // Factor 4: Stress Level (0-100 scale)
  if (stats.stressLevel !== null) {
    let stressStatus = 'Abnormal';
    let stressPoints = 2;
    
    if (stats.stressLevel <= 30) {
      stressStatus = 'Normal';
      stressPoints = 0;
    } else if (stats.stressLevel >= 31 && stats.stressLevel <= 60) {
      stressStatus = 'Moderate';
      stressPoints = 1;
    }
    
    riskScore += stressPoints;
    factors.push({ name: `Stress (${stressStatus})`, value: stats.stressLevel, risk: stressPoints });
  }

  // Factor 5: Blood Oxygen Level (SpO2)
  if (stats.bloodOxygenLevel !== null) {
    let spO2Status = 'Abnormal';
    let spO2Points = 2;
    
    if (stats.bloodOxygenLevel >= 95 && stats.bloodOxygenLevel <= 100) {
      spO2Status = 'Normal';
      spO2Points = 0;
    } else if (stats.bloodOxygenLevel >= 90 && stats.bloodOxygenLevel <= 94) {
      spO2Status = 'Moderate';
      spO2Points = 1;
    }
    
    riskScore += spO2Points;
    factors.push({ name: `SpO2 (${spO2Status})`, value: stats.bloodOxygenLevel, risk: spO2Points });
  } else {
    factors.push({ name: 'SpO2 (Not Available)', value: '-', risk: 0 });
  }

  // Factor 6: Body Temperature (°C or °F)
  if (stats.bodyTemperature !== null) {
    let tempStatus = 'Abnormal';
    let tempPoints = 2;
    const temp = stats.bodyTemperature;
    
    // Detect if Fahrenheit (85-110) or Celsius (30-44)
    if (temp >= 85 && temp <= 110) {
      // Fahrenheit scale
      if (temp >= 97 && temp <= 99.5) {
        tempStatus = 'Normal';
        tempPoints = 0;
      } else if (temp >= 99.6 && temp <= 100.4) {
        tempStatus = 'Moderate';
        tempPoints = 1;
      }
    } else {
      // Celsius scale
      if (temp >= 36.5 && temp <= 37.5) {
        tempStatus = 'Normal';
        tempPoints = 0;
      } else if (temp >= 37.6 && temp <= 38) {
        tempStatus = 'Moderate';
        tempPoints = 1;
      }
    }
    
    riskScore += tempPoints;
    factors.push({ name: `Temperature (${tempStatus})`, value: stats.bodyTemperature, risk: tempPoints });
  }

  // Factor 7: Respiratory Rate (breaths/min)
  if (stats.respiratoryRate !== null) {
    let respStatus = 'Abnormal';
    let respPoints = 2;
    
    if (stats.respiratoryRate >= 12 && stats.respiratoryRate <= 20) {
      respStatus = 'Normal';
      respPoints = 0;
    } else if ((stats.respiratoryRate >= 10 && stats.respiratoryRate <= 11) || (stats.respiratoryRate >= 21 && stats.respiratoryRate <= 24)) {
      respStatus = 'Moderate';
      respPoints = 1;
    }
    
    riskScore += respPoints;
    factors.push({ name: `Resp. Rate (${respStatus})`, value: stats.respiratoryRate, risk: respPoints });
  } else {
    factors.push({ name: 'Resp. Rate (Not Available)', value: '-', risk: 0 });
  }

  // Determine risk category (max score: 14 = 7 factors × 2 points)
  let category = 'Low';
  let color = '#27ae60';
  if (riskScore >= 11) {
    category = 'Critical';
    color = '#c0392b';
  } else if (riskScore >= 7) {
    category = 'High';
    color = '#e74c3c';
  } else if (riskScore >= 3) {
    category = 'Medium';
    color = '#f39c12';
  }

  return {
    score: riskScore,
    category,
    color,
    factors,
  };
};

const DashboardPage = ({ onNavigate }) => {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState(DEFAULT_STATS);
  const [syncStatus, setSyncStatus] = useState({ state: 'idle', message: '' });
  const [showBMIInfo, setShowBMIInfo] = useState(false);
  const [showRiskInfo, setShowRiskInfo] = useState(false);
  const [riskPresetLevel, setRiskPresetLevel] = useState(null);
  const [weeklyActivity, setWeeklyActivity] = useState(null);
  const [activityFilter, setActivityFilter] = useState('week');
  const [healthTips, setHealthTips] = useState([]);
  const [detailedRiskScore, setDetailedRiskScore] = useState(null);
  const tokenClientRef = useRef(null);
  const syncInProgressRef = useRef(false);

  const syncLabel = useMemo(() => {
    if (syncStatus.state === 'loading') return 'Syncing...';
    return 'Sync Device';
  }, [syncStatus.state]);

  const loadDashboardStats = async () => {
    try {
      // Fetch unified latest health data from backend
      const response = await healthApiService.getLatestHealthData();
      const latestData = response?.data;
      
      if (latestData) {
        // Prefer latest health record values first, then fall back to profile values.
        const resolvedWeight = getValidNumber(latestData.weight, user?.weight);
        const resolvedHeight = getValidNumber(latestData.height, user?.height);
        const bmiValue = calculateBMIValue(resolvedWeight, resolvedHeight);

        const normalizedStats = {
          ...DEFAULT_STATS,
          steps: latestData.steps ?? stats.steps ?? null,
          calories: latestData.calories ?? stats.calories ?? null,
          heartRate: latestData.heartRate ?? stats.heartRate ?? null,
          sleep: latestData.sleepHours ?? stats.sleep ?? null,
          bmiValue,
          bmi: getBMICategory(bmiValue),
          bodyTemperature: latestData.bodyTemperature ?? stats.bodyTemperature ?? null,
          bloodOxygenLevel: latestData.bloodOxygenLevel ?? stats.bloodOxygenLevel ?? null,
          respiratoryRate: latestData.respiratoryRate ?? stats.respiratoryRate ?? null,
          stressLevel: latestData.stressLevel ?? stats.stressLevel ?? null,
        };
        
        // Calculate risk level from normalized dashboard metrics.
        const risk = calculateRiskLevel(normalizedStats, user, riskPresetLevel);
        
        // Map backend latest record to dashboard stats
        const newStats = {
          ...normalizedStats,
          risk: risk.category,
          riskScore: risk.score,
          riskColor: risk.color,
          riskFactors: risk.factors,
        };
        setStats((prev) => ({ ...prev, ...newStats }));
        
        // Generate health tips and risk score
        const tips = generateHealthTips({
          ...newStats,
          sleepHours: newStats.sleep,
          weight: resolvedWeight,
          height: resolvedHeight,
        });
        setHealthTips(tips);
        
        const riskScore = calculateDetailedRiskScore({
          ...newStats,
          sleepHours: newStats.sleep,
          weight: resolvedWeight,
          height: resolvedHeight,
        });
        setDetailedRiskScore(riskScore);
      }
    } catch {
      // Keep cached/in-memory stats when API is unavailable.
    }
  };

  const loadWeeklyActivity = async () => {
    try {
      const response = await healthApiService.getFitnessDashboard();
      setWeeklyActivity(response);
    } catch (error) {
      console.error('Failed to load weekly activity:', error);
    }
  };

  const requestGoogleAccessToken = async (prompt = 'consent') => {
    if (!window.google?.accounts?.oauth2) {
      throw new Error('Google SDK not loaded. Refresh the page and try again.');
    }

    return new Promise((resolve, reject) => {
      tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: GOOGLE_FIT_SCOPES,
        callback: (response) => {
          if (response.error) {
            reject(new Error(response.error));
            return;
          }
          resolve(response);
        },
      });

      tokenClientRef.current.requestAccessToken({ prompt });
    });
  };

  const syncGoogleFit = async ({ prompt = 'consent', silent = false } = {}) => {
    if (syncInProgressRef.current) {
      if (!silent) {
        setSyncStatus({ state: 'loading', message: 'Sync is already in progress. Please wait a moment.' });
      }
      return;
    }
    syncInProgressRef.current = true;

    try {
      if (!GOOGLE_CLIENT_ID) {
        if (!silent) setSyncStatus({ state: 'error', message: 'Google client ID is missing in frontend environment.' });
        return;
      }

      if (!silent) setSyncStatus({ state: 'loading', message: 'Connecting to Google Fit...' });

      const tokenResponse = await requestGoogleAccessToken(prompt);

      const dataSources = await fetchGoogleFitDataSources(tokenResponse.access_token);

      let fitSummary = await fetchGoogleFitSummary(tokenResponse.access_token, 0, {
        includeVitals: false,
        includeSlowFallbacks: false,
        dataSources,
      });
      let daysAgoUsed = hasFitData(fitSummary) ? 0 : null;
      let usedBackfill = false;

      // Always scan recent days and merge missing metrics so one available metric
      // (like blood sugar) doesn't block heart/sleep/other vitals on first sync.
      for (let day = 1; day <= 6; day += 1) {
        const previousSignalCount = countSummarySignals(fitSummary);
        const olderSummary = await fetchGoogleFitSummary(tokenResponse.access_token, day, {
          includeVitals: false,
          includeSlowFallbacks: false,
          dataSources,
        });

        if (daysAgoUsed === null && hasFitData(olderSummary)) {
          daysAgoUsed = day;
        }

        fitSummary = mergeGoogleFitSummaries(fitSummary, olderSummary);
        const mergedSignalCount = countSummarySignals(fitSummary);

        if (mergedSignalCount > previousSignalCount) {
          usedBackfill = true;
        }

        if (mergedSignalCount >= 7) {
          break;
        }
      }

      const vitalsSnapshot = await fetchGoogleFitVitalsSnapshot(tokenResponse.access_token, dataSources, 30);
      fitSummary = mergeGoogleFitSummaries(fitSummary, vitalsSnapshot);

      if (daysAgoUsed === null && hasFitData(fitSummary)) {
        daysAgoUsed = 0;
      }

      const noFitData = !hasFitData(fitSummary);

      const fitSyncNotes = typeof fitSummary.bloodSugar === 'number'
        ? `Blood Sugar: ${fitSummary.bloodSugar} mg/dL (Source: Google Fit sync)`
        : undefined;

      if (!noFitData) {
        await healthApiService.addHealthData({
          steps: fitSummary.steps,
          calories: fitSummary.calories,
          heartRate: fitSummary.heartRate,
          sleepHours: fitSummary.sleep,
          weight: fitSummary.weight,
          height: fitSummary.height,
          bloodPressure: fitSummary.bloodPressure,
          exerciseMinutes: fitSummary.exerciseMinutes,
          bodyTemperature: fitSummary.bodyTemperature,
          temperatureUnit: fitSummary.temperatureUnit,
          bloodOxygenLevel: fitSummary.bloodOxygenLevel,
          respiratoryRate: fitSummary.respiratoryRate,
          notes: fitSyncNotes,
        });
      }

      setStats((prev) => ({
        ...prev,
        steps: fitSummary.steps ?? prev.steps,
        calories: fitSummary.calories ?? prev.calories,
        heartRate: fitSummary.heartRate ?? prev.heartRate,
        sleep: fitSummary.sleep ?? prev.sleep,
        bodyTemperature: fitSummary.bodyTemperature ?? prev.bodyTemperature,
        bloodOxygenLevel: fitSummary.bloodOxygenLevel ?? prev.bloodOxygenLevel,
        respiratoryRate: fitSummary.respiratoryRate ?? prev.respiratoryRate,
      }));

      if (!silent) {
        setSyncStatus(
          noFitData
            ? { state: 'error', message: 'Connected to Google Fit, but no supported metrics were found in the last 7 days.' }
            : {
                state: 'success',
                message: daysAgoUsed === 0
                  ? (usedBackfill ? 'Google Fit synced successfully with additional recent-data backfill.' : 'Google Fit synced successfully.')
                  : `Google Fit synced using your most recent data from ${daysAgoUsed || 0} day(s) ago.`,
              }
        );
      }

      await loadDashboardStats();
    } catch (error) {
      if (!silent) {
        setSyncStatus({
          state: 'error',
          message: error.message || 'Unable to sync Google Fit right now.',
        });
      }
    } finally {
      syncInProgressRef.current = false;
    }
  };

  useEffect(() => {
    const userKey = getUserKey(user);
    if (!userKey) return;

    try {
      const cachedStats = localStorage.getItem(getStatsCacheKey(userKey));
      if (cachedStats) {
        const parsed = JSON.parse(cachedStats);
        setStats((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore invalid cache payload.
    }

    loadDashboardStats();
    loadWeeklyActivity();
  }, [user]);

  useEffect(() => {
    const userKey = getUserKey(user);
    if (!userKey) return;
    localStorage.setItem(getStatsCacheKey(userKey), JSON.stringify(stats));
  }, [stats, user]);

  // Refresh stats when user returns to dashboard tab (from another page)
  useEffect(() => {
    const handleWindowFocus = () => {
      loadDashboardStats();
      loadWeeklyActivity();
    };

    window.addEventListener('focus', handleWindowFocus);
    return () => {
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, []);

  const handleSyncDevice = async () => {
    await syncGoogleFit({ prompt: 'consent', silent: false });
  };

  const handleEditProfile = () => {
    if (onNavigate) onNavigate('profile');
  };

  return (
    <div className="dashboard-modern-shell">
      <div className="page-banner" style={{'--banner-accent': '#6366f1'}}>
        <span className="page-banner-icon">📊</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">Your Health Dashboard</h2>
          <p className="page-banner-sub">Get a comprehensive overview of your daily health metrics and wellness status. View your Steps, Heart Rate, Calories Burned, Sleep Duration, BMI, Body Temperature, Blood Oxygen Level, Respiratory Rate, Stress Level, and Exercise Minutes all in one place. Analyze activity trends, identify health patterns, and receive personalized health tips based on your data. Sync your wearable devices to automatically track your fitness and wellness data. Your dashboard helps you understand your health at a glance and make informed decisions about your well-being.</p>
        </div>
        <button
          className={`sync-device-btn ${syncStatus.state === 'loading' ? 'loading' : ''}`}
          onClick={handleSyncDevice}
          disabled={syncStatus.state === 'loading'}
        >
          {ICONS.activity} {syncLabel}
        </button>
      </div>
      {syncStatus.message && (
        <div className={`sync-status ${syncStatus.state}`}>{syncStatus.message}</div>
      )}
      <div className="auto-report-note">
        <span className="auto-report-note-text">
          Weekly AI report is generated automatically every week end. You will receive a notification when it is ready.
        </span>
        <button className="auto-report-note-btn" onClick={() => onNavigate && onNavigate('weekly-report')}>
          Open Weekly Report
        </button>
      </div>
      <div className="dashboard-modern-row">
        {/* Health Summary */}
        <div className="dashboard-modern-card health-summary">
          <h3 className="dashboard-card-title">Health Summary</h3>
          <div className="health-summary-grid">
            <div className="summary-item">{ICONS.steps}<div><span className="summary-label">Steps</span><div className="summary-value">{stats.steps !== null ? stats.steps.toLocaleString() : '-'}</div></div></div>
            <div className="summary-item">{ICONS.heart}<div><span className="summary-label">Heart Rate</span><div className="summary-value">{stats.heartRate !== null ? `${stats.heartRate} ` : '-'}<span className="summary-unit">{stats.heartRate !== null ? 'bpm' : ''}</span></div></div></div>
            <div className="summary-item">{ICONS.calories}<div><span className="summary-label">Calories</span><div className="summary-value">{stats.calories !== null ? stats.calories : '-'} <span className="summary-unit">{stats.calories !== null ? 'kcal' : ''}</span></div></div></div>
            <div className="summary-item">{ICONS.sleep}<div><span className="summary-label">Sleep Hours</span><div className="summary-value">{stats.sleep !== null ? stats.sleep : '-'} <span className="summary-unit">{stats.sleep !== null ? 'hrs' : ''}</span></div></div></div>
            <div className="summary-item">{ICONS.bmi}<div><span className="summary-label">BMI Status</span><div className="summary-value" style={{color:'#27ae60'}}>{stats.bmiValue !== null ? `${stats.bmiValue} - ${stats.bmi}` : '-'}<button style={{marginLeft: '8px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px'}} onClick={() => setShowBMIInfo(true)} title="BMI Formula">ℹ️</button></div></div></div>
            <div className="summary-item">{ICONS.risk}<div><span className="summary-label">Risk Level</span><div className="summary-value" style={{color: stats.riskColor || '#e67e22'}}>{stats.risk !== null ? `${stats.risk}` : '-'}<button style={{marginLeft: '8px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px'}} onClick={() => setShowRiskInfo(true)} title="Risk Assessment">ℹ️</button></div></div></div>
          </div>
        </div>
        {/* Activity & Alerts */}
        <div className="dashboard-modern-card activity-alerts">
          <h3 className="dashboard-card-title">Activity & Alerts</h3>
          <div className="activity-section">
            <div className="activity-header">
              <span className="summary-label">{activityFilter === 'week' ? 'Daily Activity' : 'Weekly Activity'}</span>
              <select className="activity-select" value={activityFilter} onChange={(e) => setActivityFilter(e.target.value)}>
                <option value="week">This Week</option>
                <option value="month">Last Month</option>
              </select>
            </div>
            {/* Activity bar chart - Dynamic based on filter */}
            <div className="activity-bar-chart">
              {weeklyActivity ? (
                activityFilter === 'week' ? (
                  // This Week - Daily data
                  weeklyActivity.trends?.exerciseTrend && weeklyActivity.trends.exerciseTrend.length > 0 ? 
                    weeklyActivity.trends.exerciseTrend.map((day, i) => {
                      const maxValue = Math.max(...weeklyActivity.trends.exerciseTrend.map(d => d.value || 1), 1);
                      const height = (day.value / maxValue) * 100 || 5;
                      const date = new Date(day.date);
                      const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];
                      return <div key={i} className="bar" style={{height: `${height}%`, minHeight: '20px'}} title={`${dayName}: ${day.value} min`}></div>;
                    })
                    : [1,2,3,4,5,6,7].map((v, i) => <div key={i} className="bar" style={{height: `${v * 10}%`, minHeight: '20px'}}></div>)
                ) : (
                  // Last Month - Weekly data
                  weeklyActivity.monthlySummary && weeklyActivity.monthlySummary.length > 0 ?
                    weeklyActivity.monthlySummary.slice(0, 4).reverse().map((week, i) => {
                      const maxValue = Math.max(...weeklyActivity.monthlySummary.map(w => w.exerciseMin || 1), 1);
                      const height = (week.exerciseMin / maxValue) * 100 || 5;
                      return <div key={i} className="bar" style={{height: `${height}%`, minHeight: '20px'}} title={`${week.week}: ${week.exerciseMin} min`}></div>;
                    })
                    : [1,2,3,4].map((v, i) => <div key={i} className="bar" style={{height: `${v * 15}%`, minHeight: '20px'}}></div>)
                )
              ) : (
                [1,2,3,4].map((v, i) => <div key={i} className="bar" style={{height: `${v * 15}%`, minHeight: '20px'}}></div>)
              )}
            </div>
            <div className="activity-bar-labels">
              {weeklyActivity ? (
                activityFilter === 'week' ? (
                  // This Week - Day labels
                  weeklyActivity.trends?.exerciseTrend && weeklyActivity.trends.exerciseTrend.length > 0 ?
                    weeklyActivity.trends.exerciseTrend.map((day, i) => {
                      const date = new Date(day.date);
                      const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];
                      return <span key={i}>{dayName}</span>;
                    })
                    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => <span key={i}>{d}</span>)
                ) : (
                  // Last Month - Week labels
                  weeklyActivity.monthlySummary && weeklyActivity.monthlySummary.length > 0 ?
                    weeklyActivity.monthlySummary.slice(0, 4).reverse().map((week, i) => <span key={i}>{week.week}</span>)
                    : ['Week 1','Week 2','Week 3','Week 4'].map((w, i) => <span key={i}>{w}</span>)
                )
              ) : (
                ['Week 1','Week 2','Week 3','Week 4'].map((w, i) => <span key={i}>{w}</span>)
              )}
            </div>
          </div>
          <div className="quick-alerts">
            <div className="quick-alerts-title">Quick Alerts</div>
            {weeklyActivity?.summary ? (
              <>
                {stats.heartRate && stats.heartRate > 100 && (
                  <div className="quick-alert-item"><span className="alert-icon">{ICONS.alert}</span> <b>High HR</b>: {stats.heartRate} bpm detected</div>
                )}
                {activityFilter === 'week' ? (
                  // Weekly alerts
                  weeklyActivity.summary.totalExerciseMin && weeklyActivity.summary.totalExerciseMin < 150 && (
                    <div className="quick-alert-item"><span className="alert-icon">{ICONS.info}</span> <b>Low Activity</b>: {Math.max(0, 150 - weeklyActivity.summary.totalExerciseMin)} min remaining</div>
                  )
                ) : (
                  // Monthly perspective
                  weeklyActivity.monthlySummary && weeklyActivity.monthlySummary[0]?.exerciseMin < 150 && (
                    <div className="quick-alert-item"><span className="alert-icon">{ICONS.info}</span> <b>Recent Week Low</b>: {Math.max(0, 150 - weeklyActivity.monthlySummary[0].exerciseMin)} min remaining</div>
                  )
                )}
                {stats.sleep && stats.sleep < 7 && (
                  <div className="quick-alert-item"><span className="alert-icon">{ICONS.info}</span> <b>Low Sleep</b>: {stats.sleep} hrs (target: 7-9 hrs)</div>
                )}
                {!stats.heartRate && (!weeklyActivity.summary.totalExerciseMin || weeklyActivity.summary.totalExerciseMin >= 150) && !stats.sleep && (
                  <div className="quick-alert-item"><span className="alert-icon">{ICONS.info}</span> <b>No alerts</b> - Keep up the great work!</div>
                )}
              </>
            ) : (
              <>
                <div className="quick-alert-item"><span className="alert-icon">{ICONS.info}</span> <b>Loading</b> activity data...</div>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="dashboard-modern-row">
        {/* Health Guidance */}
        <div className="dashboard-modern-card guidance-card">
          <div className="guidance-header"><span className="guidance-icon">💡</span> <b>Health Guidance & Tips</b></div>
          {healthTips && healthTips.length > 0 ? (
            <div style={{maxHeight: '300px', overflowY: 'auto'}}>
              {healthTips.slice(0, 3).map((tip, idx) => (
                <div key={idx} style={{
                  marginBottom: '12px',
                  padding: '12px',
                  borderRadius: '8px',
                  borderLeft: `4px solid ${
                    tip.severity === 'alert' ? '#e74c3c' :
                    tip.severity === 'caution' ? '#f39c12' :
                    tip.severity === 'warning' ? '#f39c12' :
                    '#3b82f6'
                  }`,
                  backgroundColor: 
                    tip.severity === 'alert' ? '#fee' :
                    tip.severity === 'caution' ? '#fef5e6' :
                    tip.severity === 'warning' ? '#fef5e6' :
                    '#eff6ff',
                }}>
                  <div style={{fontWeight: 'bold', marginBottom: '4px', color: '#333'}}>{tip.title}</div>
                  <div style={{fontSize: '12px', color: '#666', marginBottom: '6px'}}>{tip.message}</div>
                  <div style={{fontSize: '11px', fontStyle: 'italic', color: '#888'}}>→ {tip.action}</div>
                </div>
              ))}
              {healthTips.length > 3 && (
                <div style={{textAlign: 'center', marginTop: '12px', fontSize: '12px', color: '#666'}}>
                  +{healthTips.length - 3} more tips
                </div>
              )}
            </div>
          ) : (
            <div className="guidance-text" style={{color: '#27ae60', fontWeight: 'bold'}}>
              ✓ Great job! No health alerts. Keep maintaining your healthy lifestyle.
            </div>
          )}
        </div>
        {/* Profile */}
        <div className="dashboard-modern-card profile-card">
          <div className="profile-header">{ICONS.profile} <b>Profile</b> <button className="edit-profile-btn" onClick={handleEditProfile}>Edit</button></div>
          <div className="profile-info">
            <div><b>Name:</b> {user?.name || '-'}</div>
            <div><b>Email:</b> {user?.email || '-'}</div>
          </div>
        </div>
      </div>

      {/* BMI Info Modal */}
      {showBMIInfo && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '30px',
            maxWidth: '500px',
            width: '90%',
            boxShadow: '0 10px 40px rgba(0, 0, 0, 0.2)',
          }}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px'}}>
              <h2 style={{margin: 0, color: '#333'}}>BMI Formula</h2>
              <button onClick={() => setShowBMIInfo(false)} style={{background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer'}}>✕</button>
            </div>
            
            <div style={{marginBottom: '20px', padding: '15px', backgroundColor: '#f0f8ff', borderRadius: '8px', border: '2px solid #6366f1'}}>
              <p style={{margin: '0 0 10px 0', fontSize: '14px', color: '#666'}}>BMI is calculated using:</p>
              <p style={{margin: '10px 0', fontSize: '18px', fontWeight: 'bold', color: '#333', fontFamily: 'monospace'}}>
                BMI = Weight (kg) / Height (m)²
              </p>
            </div>

            <div style={{marginBottom: '20px'}}>
              <h3 style={{margin: '15px 0 10px 0', color: '#333', fontSize: '16px'}}>BMI Categories:</h3>
              <table style={{width: '100%', borderCollapse: 'collapse'}}>
                <tbody>
                  <tr style={{borderBottom: '1px solid #ddd'}}>
                    <td style={{padding: '8px', fontWeight: 'bold', color: '#333'}}>Below 18.5</td>
                    <td style={{padding: '8px', color: '#ff9800'}}>Underweight</td>
                  </tr>
                  <tr style={{borderBottom: '1px solid #ddd', backgroundColor: '#e8f5e9'}}>
                    <td style={{padding: '8px', fontWeight: 'bold', color: '#333'}}>18.5 - 24.9</td>
                    <td style={{padding: '8px', color: '#27ae60', fontWeight: 'bold'}}>Normal ✓</td>
                  </tr>
                  <tr style={{borderBottom: '1px solid #ddd'}}>
                    <td style={{padding: '8px', fontWeight: 'bold', color: '#333'}}>25 - 29.9</td>
                    <td style={{padding: '8px', color: '#ff9800'}}>Overweight</td>
                  </tr>
                  <tr>
                    <td style={{padding: '8px', fontWeight: 'bold', color: '#333'}}>30+</td>
                    <td style={{padding: '8px', color: '#e74c3c'}}>Obese</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style={{marginBottom: '15px', padding: '15px', backgroundColor: '#fff3cd', borderRadius: '8px', borderLeft: '4px solid #ffc107'}}>
              <p style={{margin: 0, fontSize: '14px', color: '#666'}}>
                <strong>📋 Note:</strong> BMI is a general health indicator. Consult a healthcare provider for personalized health advice.
              </p>
            </div>

            <button onClick={() => setShowBMIInfo(false)} style={{
              width: '100%',
              padding: '12px',
              backgroundColor: '#6366f1',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}>
              Close
            </button>
          </div>
        </div>
      )}

      {/* Risk Info Modal */}
      {showRiskInfo && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '30px',
            maxWidth: '600px',
            width: '90%',
            maxHeight: '80vh',
            overflowY: 'auto',
            boxShadow: '0 10px 40px rgba(0, 0, 0, 0.2)',
          }}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px'}}>
              <h2 style={{margin: 0, color: '#333'}}>Health Risk Assessment</h2>
              <button onClick={() => setShowRiskInfo(false)} style={{background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer'}}>✕</button>
            </div>
            
            <div style={{marginBottom: '20px', padding: '15px', backgroundColor: '#f0f8ff', borderRadius: '8px', border: '2px solid #6366f1'}}>
              <p style={{margin: '0 0 10px 0', fontSize: '14px', color: '#666'}}>Your overall risk score is calculated based on:</p>
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px'}}>
                <div>
                  <p style={{margin: '5px 0', fontSize: '18px', fontWeight: 'bold', color: '#333'}}>
                    Score: <span style={{color: stats.riskColor}}>{stats.riskScore !== null ? stats.riskScore : '-'}</span> / 14
                  </p>
                  <p style={{margin: '5px 0', fontSize: '16px', fontWeight: 'bold', color: stats.riskColor}}>
                    Category: {stats.risk}
                  </p>
                </div>
                <div style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '50%',
                  backgroundColor: stats.riskColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  fontSize: '32px',
                  fontWeight: 'bold'
                }}>
                  {stats.riskScore !== null ? Math.round((stats.riskScore / 14) * 100) : '-'}%
                </div>
              </div>
            </div>

            <div style={{marginBottom: '20px', padding: '15px', backgroundColor: '#fff9e6', borderRadius: '8px', border: '2px solid #f39c12'}}>
              <h3 style={{margin: '0 0 10px 0', color: '#333', fontSize: '16px'}}>📍 Set Manual Risk Level (Optional)</h3>
              <p style={{margin: '0 0 10px 0', fontSize: '14px', color: '#666'}}>Use this to override automatic calculation:</p>
              <div style={{display: 'flex', gap: '10px', flexWrap: 'wrap'}}>
                <button 
                  onClick={() => { setRiskPresetLevel(riskPresetLevel === 1 ? null : 1); }}
                  style={{
                    padding: '10px 16px',
                    borderRadius: '6px',
                    border: riskPresetLevel === 1 ? '3px solid #27ae60' : '2px solid #ddd',
                    backgroundColor: riskPresetLevel === 1 ? '#e8f5e9' : '#f9f9f9',
                    color: riskPresetLevel === 1 ? '#27ae60' : '#666',
                    fontWeight: riskPresetLevel === 1 ? 'bold' : '600',
                    cursor: 'pointer',
                    fontSize: '14px'
                  }}
                >
                  ✓ Level 1 (Low)
                </button>
                <button 
                  onClick={() => { setRiskPresetLevel(riskPresetLevel === 2 ? null : 2); }}
                  style={{
                    padding: '10px 16px',
                    borderRadius: '6px',
                    border: riskPresetLevel === 2 ? '3px solid #f39c12' : '2px solid #ddd',
                    backgroundColor: riskPresetLevel === 2 ? '#fff3cd' : '#f9f9f9',
                    color: riskPresetLevel === 2 ? '#f39c12' : '#666',
                    fontWeight: riskPresetLevel === 2 ? 'bold' : '600',
                    cursor: 'pointer',
                    fontSize: '14px'
                  }}
                >
                  ⚠ Level 2 (Medium)
                </button>
                <button 
                  onClick={() => { setRiskPresetLevel(riskPresetLevel === 3 ? null : 3); }}
                  style={{
                    padding: '10px 16px',
                    borderRadius: '6px',
                    border: riskPresetLevel === 3 ? '3px solid #e74c3c' : '2px solid #ddd',
                    backgroundColor: riskPresetLevel === 3 ? '#ffe6e6' : '#f9f9f9',
                    color: riskPresetLevel === 3 ? '#e74c3c' : '#666',
                    fontWeight: riskPresetLevel === 3 ? 'bold' : '600',
                    cursor: 'pointer',
                    fontSize: '14px'
                  }}
                >
                  🔴 Level 3 (High)
                </button>
              </div>
            </div>

            <div style={{marginBottom: '20px'}}>
              <h3 style={{margin: '15px 0 10px 0', color: '#333', fontSize: '16px'}}>Risk Categories:</h3>
              <table style={{width: '100%', borderCollapse: 'collapse'}}>
                <tbody>
                  <tr style={{borderBottom: '1px solid #ddd', backgroundColor: '#e8f5e9'}}>
                    <td style={{padding: '8px', fontWeight: 'bold', color: '#333'}}>Low (0-2 points)</td>
                    <td style={{padding: '8px', color: '#27ae60'}}>✓ Healthy</td>
                  </tr>
                  <tr style={{borderBottom: '1px solid #ddd', backgroundColor: '#fff9e6'}}>
                    <td style={{padding: '8px', fontWeight: 'bold', color: '#333'}}>Medium (3-6 points)</td>
                    <td style={{padding: '8px', color: '#f39c12'}}>⚠ Monitor</td>
                  </tr>
                  <tr style={{borderBottom: '1px solid #ddd', backgroundColor: '#ffe6e6'}}>
                    <td style={{padding: '8px', fontWeight: 'bold', color: '#333'}}>High (7-10 points)</td>
                    <td style={{padding: '8px', color: '#e74c3c'}}>⚠ Attention</td>
                  </tr>
                  <tr style={{backgroundColor: '#ffd6d6'}}>
                    <td style={{padding: '8px', fontWeight: 'bold', color: '#333'}}>Critical (11-14 points)</td>
                    <td style={{padding: '8px', color: '#c0392b'}}>🔴 Urgent</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style={{marginBottom: '20px'}}>
              <h3 style={{margin: '15px 0 10px 0', color: '#333', fontSize: '16px'}}>Your Risk Factors:</h3>
              {stats.riskFactors && stats.riskFactors[0]?.name === 'Manual Risk Level' ? (
                <div style={{marginBottom: '12px', padding: '10px', backgroundColor: '#e8f5e9', borderRadius: '6px', border: '1px solid #27ae60'}}>
                  <p style={{margin: 0, fontSize: '14px', color: '#27ae60', fontWeight: '600'}}>📍 Using Manual Risk Level - Automatic calculation is overridden</p>
                </div>
              ) : (
                <div style={{marginBottom: '12px', padding: '10px', backgroundColor: '#eaf3ff', borderRadius: '6px', border: '1px solid #3b82f6'}}>
                  <p style={{margin: 0, fontSize: '14px', color: '#3b82f6', fontWeight: '600'}}>🧮 Calculated from 7 health factors</p>
                </div>
              )}
              <table style={{width: '100%', borderCollapse: 'collapse'}}>
                <thead>
                  <tr style={{backgroundColor: '#f5f5f5', borderBottom: '2px solid #ddd'}}>
                    <th style={{padding: '10px', textAlign: 'left', fontWeight: 'bold', color: '#333'}}>Factor</th>
                    <th style={{padding: '10px', textAlign: 'center', fontWeight: 'bold', color: '#333'}}>Your Value</th>
                    <th style={{padding: '10px', textAlign: 'center', fontWeight: 'bold', color: '#333'}}>Risk Points</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.riskFactors && stats.riskFactors.map((factor, idx) => (
                    <tr key={idx} style={{borderBottom: '1px solid #eee'}}>
                      <td style={{padding: '10px', color: '#333'}}>{factor.name}</td>
                      <td style={{padding: '10px', textAlign: 'center', color: '#666'}}>{factor.value}</td>
                      <td style={{padding: '10px', textAlign: 'center', fontWeight: 'bold', color: factor.risk > 2 ? '#e74c3c' : '#333'}}>{factor.risk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{marginBottom: '15px', padding: '15px', backgroundColor: '#fff3cd', borderRadius: '8px', borderLeft: '4px solid #ffc107'}}>
              <p style={{margin: 0, fontSize: '14px', color: '#666'}}>
                <strong>⚕️ Recommendation:</strong> This assessment is for information only. Consult a healthcare provider to discuss your health status and personalized treatment options.
              </p>
            </div>

            <button onClick={() => setShowRiskInfo(false)} style={{
              width: '100%',
              padding: '12px',
              backgroundColor: '#6366f1',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
