/**
 * Distance calculation utilities using Haversine formula
 */

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 - Latitude of first point
 * @param {number} lon1 - Longitude of first point
 * @param {number} lat2 - Latitude of second point
 * @param {number} lon2 - Longitude of second point
 * @returns {number} Distance in kilometers
 */
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 100) / 100; // Round to 2 decimal places
};

/**
 * Convert degrees to radians
 */
const toRadians = (degrees) => {
  return degrees * (Math.PI / 180);
};

/**
 * Calculate Estimated Time of Arrival (ETA)
 * @param {number} distance - Distance in kilometers
 * @param {number} averageSpeed - Average speed in km/h
 * @returns {number} ETA in minutes
 */
export const calculateETA = (distance, averageSpeed) => {
  if (averageSpeed <= 0) {
    return null; // Invalid speed
  }

  const hours = distance / averageSpeed;
  const minutes = Math.round(hours * 60);

  return minutes;
};

/**
 * Calculate average speed from multiple tracking points
 * @param {Array} trackingPoints - Array of tracking objects with speed property
 * @returns {number} Average speed in km/h
 */
export const calculateAverageSpeed = (trackingPoints) => {
  if (!trackingPoints || trackingPoints.length === 0) {
    return 0;
  }

  const speeds = trackingPoints
    .filter(point => point.speed && point.speed > 0)
    .map(point => point.speed);

  if (speeds.length === 0) {
    return 0;
  }

  const sum = speeds.reduce((acc, speed) => acc + speed, 0);
  return Math.round((sum / speeds.length) * 100) / 100;
};

