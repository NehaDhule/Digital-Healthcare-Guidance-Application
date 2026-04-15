/**
 * Health Data Storage Verification Utility
 * Use this to verify that health data is being stored properly in MongoDB
 */

import healthApiService from './healthApiService';
import { generateHealthTips, calculateDetailedRiskScore } from './healthTipsGenerator';

/**
 * Test function to verify health data storage
 * Call this from browser console: verifyHealthDataStorage()
 */
export const verifyHealthDataStorage = async () => {
  console.log('🔍 Starting Health Data Storage Verification...\n');

  try {
    // Call the backend verification endpoint
    const verification = await healthApiService.verifyHealthDataStorage();
    
    console.log('✅ Verification Result:', verification);
    
    if (verification.success || verification.message) {
      console.log('\n📊 Storage Status:');
      console.log('-----------------------------------');
      
      const fields = verification.verification.fields;
      Object.entries(fields).forEach(([key, value]) => {
        const status = value !== null && value !== undefined ? '✅' : '⚠️';
        console.log(`${status} ${key}: ${value || 'Not recorded'}`);
      });
      
      console.log('\n📈 Summary:');
      console.log(`Total Records: ${verification.verification.storageStatus.healthDataRecords}`);
      console.log(`Latest Data Exists: ${verification.verification.storageStatus.latestDataExists ? 'Yes' : 'No'}`);
      console.log(`Fields with Data: ${verification.verification.storageStatus.allFieldsPresent}`);
    }

    return verification;
  } catch (error) {
    console.error('❌ Verification Failed:', error);
    return null;
  }
};

/**
 * Sample health data for testing
 */
export const SAMPLE_HEALTH_DATA = {
  steps: 5000,
  calories: 1800,
  weight: 70,
  height: 175,
  bloodPressure: { systolic: 120, diastolic: 80 },
  heartRate: 75,
  sleepHours: 7.5,
  exerciseMinutes: 45,
  waterIntake: 2.5,
  bodyTemperature: 37.2,
  temperatureUnit: 'C',
  bloodOxygenLevel: 98,
  respiratoryRate: 16,
  stressLevel: 35,
  symptoms: [],
  notes: 'Test data entry',
};

/**
 * Test tip generation and risk calculation
 */
export const testHealthTipsAndRisk = (userData = SAMPLE_HEALTH_DATA) => {
  console.log('\n🧪 Testing Health Tips and Risk Calculation...\n');

  // Generate tips
  const tips = generateHealthTips(userData);
  console.log('📋 Generated Tips:', tips.length > 0 ? tips : 'No tips (all metrics optimal)');
  tips.forEach((tip, idx) => {
    console.log(`\n  Tip ${idx + 1}: ${tip.title}`);
    console.log(`  Severity: ${tip.severity}`);
    console.log(`  Message: ${tip.message}`);
    console.log(`  Action: ${tip.action}`);
  });

  // Calculate risk
  const riskScore = calculateDetailedRiskScore(userData);
  console.log('\n\n⚠️  Risk Assessment:');
  console.log(`Risk Level: ${riskScore.riskLevel}`);
  console.log(`Score: ${riskScore.score}/${riskScore.maxScore}`);
  console.log(`Percentage: ${riskScore.percentage}%`);
  console.log(`Color: ${riskScore.riskColor}`);

  console.log('\n📊 Risk Breakdown:');
  Object.entries(riskScore.breakdown).forEach(([metric, data]) => {
    console.log(`  ${metric.toUpperCase()}: ${data.status} (${data.points} points) - Value: ${data.value}`);
  });

  return { tips, riskScore };
};

/**
 * Log all data to console in formatted way
 */
export const logHealthDataSummary = (stats, user) => {
  console.clear();
  console.log('%c=== HEALTH DATA SUMMARY ===', 'color: #27ae60; font-size: 18px; font-weight: bold;');
  
  console.log('\n%c👤 User Information:', 'color: #3b82f6; font-weight: bold;');
  console.table({
    Name: user?.name || 'N/A',
    Age: user?.age || 'N/A',
    Height: user?.height ? `${user.height} cm` : 'N/A',
    Weight: user?.weight ? `${user.weight} kg` : 'N/A',
  });

  console.log('\n%c📊 Vital Stats:', 'color: #3b82f6; font-weight: bold;');
  console.table({
    'Heart Rate': stats.heartRate ? `${stats.heartRate} bpm` : 'N/A',
    'Blood Pressure': stats.bloodPressure ? `${stats.bloodPressure}` : 'N/A',
    'Blood Oxygen': stats.bloodOxygenLevel ? `${stats.bloodOxygenLevel}%` : 'N/A',
    'Temperature': stats.bodyTemperature ? `${stats.bodyTemperature}°` : 'N/A',
    'Respiratory Rate': stats.respiratoryRate ? `${stats.respiratoryRate}/min` : 'N/A',
  });

  console.log('\n%c🏃 Activity & Lifestyle:', 'color: #3b82f6; font-weight: bold;');
  console.table({
    Steps: stats.steps || 'N/A',
    Calories: stats.calories ? `${stats.calories} kcal` : 'N/A',
    Sleep: stats.sleep ? `${stats.sleep} hrs` : 'N/A',
    'Stress Level': stats.stressLevel ? `${stats.stressLevel}/100` : 'N/A',
  });

  console.log('\n%c⚠️  Risk Assessment:', 'color: #e74c3c; font-weight: bold;');
  console.table({
    'Risk Level': stats.risk || 'N/A',
    Score: stats.riskScore ? `${stats.riskScore}/14` : 'N/A',
    Category: stats.riskCategory || 'N/A',
  });

  console.log('\n✅ Data verification complete!');
};

export default {
  verifyHealthDataStorage,
  testHealthTipsAndRisk,
  logHealthDataSummary,
  SAMPLE_HEALTH_DATA,
};
