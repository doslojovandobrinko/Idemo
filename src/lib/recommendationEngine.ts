import { Recommendation, Category } from '../types';
import { getLocalPreferenceBoost, LocalPreferenceProfile } from './preferenceEngine';
import {
  isOutdoorRecommendation,
  getRecommendationSeasonalProfile,
  isRecommendationInSeason,
} from './weatherAdvisoryService';
import { parseCost } from './costParser';

export interface UserPreferences {
  budget: number;
  time: number;
  days: string;
  timeOfDay: string;
  selectedCategories: string[];
  ratings?: Record<string, { vibe: 'like' | 'intrigue' | 'dislike'; tags?: string[] }>;
  implicitTastes?: Record<string, number>;
  lpeProfile?: LocalPreferenceProfile;
  
  // Contextual Intelligence Fields
  currentWeather?: 'Sunny' | 'Rainy' | 'Snowy' | 'Cloudy';
  currentDayOfWeek?: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  currentTimeMinutes?: number;
  currentMonth?: number; // 1..12 calendar month for seasonal suitability
  proximityReference?: 'expo' | 'hotel' | 'zemun' | 'none';
  maxWalkingDistanceKm?: number;
  orbitX?: number;
  orbitY?: number;
  isCustomOrbit?: boolean;

  // Day-Plan Planning Context Isolation Flag
  isPlanningContext?: boolean;
}

// Self-contained Haversine formula for distance calculation in kilometers
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// Authoritative indoor/outdoor classification is imported from weatherAdvisoryService.ts

export function scoreRecommendation(rec: Recommendation, prefs: UserPreferences): number {
  let score = 0;

  const isCustom = Boolean(prefs.isCustomOrbit);
  const secondaryScale = isCustom ? 0.2 : 1.0;

  // 0. Sentiment Feedback Adjustments (Super high priority, direct user signal)
  if (prefs.ratings && prefs.ratings[rec.id]) {
    const feedback = prefs.ratings[rec.id];
    if (feedback.vibe === 'like') {
      score += 150;
    } else if (feedback.vibe === 'intrigue') {
      score += 50;
    } else if (feedback.vibe === 'dislike') {
      score -= isCustom ? 500 : 200; // Penalize so it drops to bottom
    }
  }

  // 0.1 On-Device Preference Learning (Implicit Taste Profile)
  if (prefs.implicitTastes) {
    const recInterest = prefs.implicitTastes[`rec_${rec.id}`] || 0;
    score += Math.min(60, recInterest * 15) * secondaryScale; // cap at +60

    const recCats = typeof rec.category === 'string'
      ? rec.category.split(',').map(s => s.trim())
      : [rec.category];
    
    let maxCatInterest = 0;
    for (const cat of recCats) {
      const catInterest = prefs.implicitTastes[`cat_${cat}`] || 0;
      if (catInterest > maxCatInterest) {
        maxCatInterest = catInterest;
      }
    }
    score += Math.min(45, maxCatInterest * 10) * secondaryScale; // cap at +45
  }

  // 0.2 Invisible Local Preference Engine (LPE) Boost
  const lpeBoost = getLocalPreferenceBoost(rec, prefs.lpeProfile);
  score += lpeBoost * secondaryScale;

  // 0.3 Multi-dimensional Mood Orbit Proximity and Attribute Similarity
  if (prefs.orbitX !== undefined && prefs.orbitY !== undefined) {
    // Map orbit [0, 1] to [-5, +5] space
    const targetX = (prefs.orbitX - 0.5) * 10;
    const targetY = (0.5 - prefs.orbitY) * 10;

    let recX = rec.coordinateX;
    let recY = rec.coordinateY;

    // If item lacks explicit 2D spatial coordinates, derive fallback based on primary category
    if (recX === undefined || recY === undefined) {
      const primaryCat = typeof rec.category === 'string'
        ? rec.category.split(',')[0].trim()
        : (rec.category || '');
      
      const catCoordsMap: Record<string, { x: number; y: number }> = {
        [Category.HISTORY]: { x: -2.0, y: 2.5 },
        [Category.NATURE]: { x: 3.5, y: -3.8 },
        [Category.GASTRONOMY]: { x: -2.5, y: 1.5 },
        [Category.CLUBBING]: { x: 2.0, y: 3.5 },
        [Category.WELLBEING]: { x: -3.0, y: -2.5 },
        [Category.TRAVEL]: { x: 2.0, y: -1.5 },
        [Category.MEDICAL]: { x: -3.5, y: 1.0 },
      };

      const derived = catCoordsMap[primaryCat] || { x: 1.5, y: -1.5 };
      recX = recX ?? derived.x;
      recY = recY ?? derived.y;
    }

    // A. Spatial Proximity (Euclidean distance)
    const euclideanDistance = Math.hypot(targetX - recX, targetY - recY);
    const maxPossibleDist = 14.142; // Math.hypot(10, 10)

    if (isCustom) {
      // Direct Spatial Proximity Dominance:
      // When visitor sets and applies the Mood Orb, physical Euclidean distance directly prioritizes closest matches first,
      // followed deterministically by next closest, etc.
      const spatialDominance = Math.max(0, 1000 - (euclideanDistance * 75));
      score += spatialDominance;

      // Small secondary alignment for semantic attributes (energy, urbanity, luxury)
      const targetEnergy = Math.round((targetX + 5) * 10) / 10;
      const targetUrbanity = Math.round((targetY + 5) * 10) / 10;
      const targetLuxury = Math.min(10, Math.max(1, (prefs.budget / 500) * 10));
      const energyDiff = Math.abs((rec.energy ?? 5) - targetEnergy);
      const urbanityDiff = Math.abs((rec.urbanity ?? 5) - targetUrbanity);
      const luxuryDiff = Math.abs((rec.luxury ?? 5) - targetLuxury);
      const semanticDiff = (energyDiff + urbanityDiff + luxuryDiff) / 3;
      const semanticSimilarity = Math.max(0, 15 - (semanticDiff / 9) * 15);
      score += semanticSimilarity;
    } else {
      const spatialProximity = Math.max(0, 100 - (euclideanDistance / maxPossibleDist) * 100);

      // B. Semantic Attribute Similarity (matching multi-dimensional features)
      const targetEnergy = Math.round((targetX + 5) * 10) / 10; // emotional/energy
      const targetUrbanity = Math.round((targetY + 5) * 10) / 10; // environment/urbanity
      const targetLuxury = Math.min(10, Math.max(1, (prefs.budget / 500) * 10)); // budget-based luxury

      const energyDiff = Math.abs((rec.energy ?? 5) - targetEnergy);
      const urbanityDiff = Math.abs((rec.urbanity ?? 5) - targetUrbanity);
      const luxuryDiff = Math.abs((rec.luxury ?? 5) - targetLuxury);
      const semanticDiff = (energyDiff + urbanityDiff + luxuryDiff) / 3;
      const semanticSimilarity = Math.max(0, 100 - (semanticDiff / 9) * 100);

      // Combined Spatial-Semantic matching score (70% spatial weight, 30% semantic attribute similarity weight)
      const combinedSpaceSemantic = (spatialProximity * 0.70) + (semanticSimilarity * 0.30);
      
      // Add up to 350 points boost based on high-quality matching (Mood Orbit Primary Signal)
      score += (combinedSpaceSemantic / 100) * 350;
    }
  }

  // 1. Category/Vibe Match (High Priority)
  const selectedCategories = Array.isArray(prefs.selectedCategories) ? prefs.selectedCategories : [];
  const recCats = typeof rec.category === 'string'
    ? rec.category.split(',').map(s => s.trim())
    : [rec.category];
  const matchingCatsCount = recCats.filter(cat => selectedCategories.includes(cat)).length;
  
  // Normalized Vibe score: 1.0 if any category matches, plus extra weight for additional category matches
  const vibeScore = matchingCatsCount > 0 
    ? Math.min(1.0, 0.7 + 0.3 * (matchingCatsCount / Math.max(1, selectedCategories.length))) 
    : 0.0;

  // 2. Budget Match (Gate 3C: evaluate parsed min/max/open-ended/unknown expenditure without treating unknown as €0)
  const userBudget =
    typeof prefs.budget === 'number' && Number.isFinite(prefs.budget) && prefs.budget > 0
      ? prefs.budget
      : 100;
  const parsedCost = parseCost(rec.estimatedCost);

  // Normalized Budget score (0..1)
  let budgetScore = 0;
  if (parsedCost.kind === 'unknown' || parsedCost.minEur === null) {
    // Unknown expenditure is never silently treated as Free (€0); rank conservatively below verified affordable options
    budgetScore = 0.35;
  } else if (
    !parsedCost.isOpenEnded &&
    parsedCost.maxEur !== null &&
    parsedCost.maxEur <= userBudget
  ) {
    // Complete known venue cost fits within budget; reward thoughtful budget utilization
    budgetScore = 0.8 + 0.2 * (parsedCost.maxEur / Math.max(1, userBudget));
  } else if (parsedCost.minEur <= userBudget) {
    // Floor fits within budget, but maximum exceeds budget or is open-ended
    const upperRef =
      parsedCost.maxEur ?? parsedCost.statedUpperAnchorEur ?? Math.max(parsedCost.minEur * 2, userBudget + 50);
    const excessRatio = Math.max(0, (upperRef - userBudget) / Math.max(50, userBudget));
    budgetScore = Math.max(0.1, 0.55 - Math.min(0.45, excessRatio * 0.25));
  } else {
    // Even minimum venue expenditure exceeds budget: decay rapidly toward 0
    const excess = parsedCost.minEur - userBudget;
    budgetScore = Math.max(0, 0.15 * (1 - excess / Math.max(50, userBudget)));
  }

  // 3. Time Available Match (Free Time)
  const userTime = typeof prefs.time === 'number' ? prefs.time : 24;
  let durationInHours = 0;
  if (rec.duration.includes('day')) {
    const dayMatch = rec.duration.match(/\d+/);
    durationInHours = dayMatch ? parseInt(dayMatch[0]) * 24 : 24;
  } else {
    const hourMatch = rec.duration.match(/\d+/);
    durationInHours = hourMatch ? parseInt(hourMatch[0]) : 4;
  }

  const travelMins = typeof rec.travelTimeMinutes === 'number' ? rec.travelTimeMinutes : 15;
  const totalDurationMinutes = (durationInHours * 60) + travelMins;
  const totalDurationHours = totalDurationMinutes / 60;

  // Normalized Time score
  let timeScore = 0;
  if (totalDurationHours <= userTime) {
    // High score for fitting in available time; higher for utilizing the time well (perfect fit)
    timeScore = 0.8 + 0.2 * (totalDurationHours / Math.max(1, userTime));
  } else {
    // Over time: score decays rapidly down to 0
    const excessHours = totalDurationHours - userTime;
    timeScore = Math.max(0, 1.0 - (excessHours / Math.max(4, userTime)));
  }

  // Intelligent Multi-Factor Combination Score (Weighted Sum)
  // This ensures changing budget or time instantly and dynamically realigns recommendations!
  const combinedScore = (vibeScore * 0.4) + (budgetScore * 0.3) + (timeScore * 0.3);
  score += combinedScore * 100 * secondaryScale; // Refinement contribution

  // 4. Heuristic for User-Selected Preference (Time of Day)
  const hasEveningCat = recCats.includes(Category.CLUBBING) || recCats.includes(Category.GASTRONOMY);
  if (prefs.timeOfDay === 'Evening' && hasEveningCat) {
    score += 40 * secondaryScale;
  }
  const hasWorkingHourMatch = !recCats.includes(Category.CLUBBING);
  if (prefs.timeOfDay === 'Working hours' && hasWorkingHourMatch) {
    score += 20 * secondaryScale;
  }

  // 5. Ambient Smart Defaults & Contextual Intelligence
  let ambientScore = 0;
  const isOutdoor = isOutdoorRecommendation(rec);
  
  // A. Weather-Driven Suitability
  let weather: string | undefined = prefs.currentWeather;
  if (!weather && !prefs.isPlanningContext) {
    weather = 'Sunny'; // Default fallback ONLY for normal recommendations
  }
  if (weather === 'Sunny') {
    if (isOutdoor) {
      ambientScore += 35; // Sun-drenched open air boost
    } else {
      ambientScore -= 5;
    }
  } else if (weather === 'Rainy') {
    if (isOutdoor) {
      ambientScore -= 50; // Severe rain outdoor penalty
    } else {
      ambientScore += 45; // Cozy indoor refuge boost
    }
  } else if (weather === 'Snowy') {
    // Boost winter attractions (e.g. Kopaonik mountain resort)
    const isWinterResort = rec.title.toLowerCase().includes('kopaonik') || rec.location.toLowerCase().includes('kopaonik');
    if (isWinterResort) {
      ambientScore += 65;
    } else if (isOutdoor) {
      ambientScore -= 35; // Standard cold outdoor penalty
    } else {
      ambientScore += 30; // Warm cozy indoor spa/food boost
    }
  } else if (weather === 'Cloudy') {
    ambientScore += 15; // Balanced general boost
  }

  // A2. Seasonal & Mountain / Indoor-Outdoor Suitability (May–Sep mountain window, Apr–Oct warm water/cave window)
  const activeMonth =
    typeof prefs.currentMonth === 'number' && prefs.currentMonth >= 1 && prefs.currentMonth <= 12
      ? Math.round(prefs.currentMonth)
      : !prefs.isPlanningContext
        ? new Date().getMonth() + 1
        : undefined;

  if (activeMonth !== undefined) {
    const seasonalProfile = getRecommendationSeasonalProfile(rec);
    const inSeason = isRecommendationInSeason(rec, activeMonth);
    if (!inSeason) {
      ambientScore -= 110; // Push out-of-season mountain (Oct–Apr) & closed water/cave venues below open options
    } else if (seasonalProfile.seasonWindow === 'mountain_may_sep') {
      ambientScore += 20; // Peak alpine/mountain operating window boost (May–Sep)
    }
    const isCoolSeasonMonth = activeMonth >= 11 || activeMonth <= 3;
    if (!isOutdoor && isCoolSeasonMonth) {
      ambientScore += 20; // Favor sheltered indoor cultural, wine & culinary sanctuaries in winter
    }
  }

  // B. Day of the Week Context
  let day: string | undefined = prefs.currentDayOfWeek;
  if (!day && !prefs.isPlanningContext) {
    day = 'Tuesday'; // Default fallback ONLY for normal recommendations
  }
  if (day) {
    const isWeekend = ['Friday', 'Saturday', 'Sunday'].includes(day);
    if (isWeekend) {
      // Weekend matches high-investment, nightlife, adventure or nature excursions
      if (recCats.includes(Category.CLUBBING) || recCats.includes(Category.TRAVEL) || recCats.includes(Category.NATURE) || totalDurationHours > 4) {
        ambientScore += 30;
      }
    } else {
      // Weekdays match historic center exploration, culinary evenings, or quick wellbeing rituals
      if (recCats.includes(Category.HISTORY) || recCats.includes(Category.WELLBEING) || (recCats.includes(Category.GASTRONOMY) && totalDurationHours <= 3)) {
        ambientScore += 25;
      }
    }
  }

  // C. Current Hour of Day Context
  let activeHour: number | undefined = undefined;
  if (prefs.currentTimeMinutes !== undefined) {
    activeHour = Math.floor(prefs.currentTimeMinutes / 60);
  } else if (!prefs.isPlanningContext) {
    // Fallback to system hours or timeOfDay ONLY for normal recommendations
    if (prefs.timeOfDay === 'Evening') {
      activeHour = 20;
    } else if (prefs.timeOfDay === 'Working hours') {
      activeHour = 14;
    } else {
      activeHour = new Date().getHours();
    }
  }

  if (activeHour !== undefined) {
    // Sunrise/Morning Weighting (5:00 - 10:00)
    if (activeHour >= 5 && activeHour < 11) {
      if (isOutdoor && (rec.title.toLowerCase().includes('viewpoint') || rec.location.toLowerCase().includes('tara') || rec.title.toLowerCase().includes('fortress'))) {
        ambientScore += 25;
      }
      if (recCats.includes(Category.WELLBEING)) {
        ambientScore += 15;
      }
    }

    // Midday Heat Weighting (11:00 - 16:00)
    if (activeHour >= 11 && activeHour < 16) {
      if (!isOutdoor && (recCats.includes(Category.HISTORY) || recCats.includes(Category.WELLBEING) || recCats.includes(Category.MEDICAL))) {
        ambientScore += 20;
      } else if (isOutdoor) {
        ambientScore -= 15;
      }
    }

    // Sunset/Twilight Weighting (17:00 - 20:30)
    if (activeHour >= 17 && activeHour <= 20) {
      if (isOutdoor && (rec.title.toLowerCase().includes('sunset') || rec.title.toLowerCase().includes('kayak') || rec.location.toLowerCase().includes('riverfront') || rec.title.toLowerCase().includes('fortress'))) {
        ambientScore += 35;
      }
    }

    // Late-Night Priority (21:00 - 4:00)
    if (activeHour >= 21 || activeHour <= 4) {
      if (recCats.includes(Category.CLUBBING) || recCats.includes(Category.GASTRONOMY)) {
        ambientScore += 40;
      } else if (isOutdoor && !recCats.includes(Category.CLUBBING)) {
        ambientScore -= 30; // Day-centric outdoor spots penalized
      }
    }
  }

  // D. Proximity & Geolocation Coords Context (Inversely proportional score)
  const refCoords = {
    expo: { lat: 44.7176, lng: 20.2794 },
    hotel: { lat: 44.8154, lng: 20.4607 }, // Republic Square center
    zemun: { lat: 44.8415, lng: 20.4136 },
    none: null
  };

  const refKey = prefs.proximityReference || 'none';
  const selectedRef = refCoords[refKey];
  const recCoords = rec.coordinates || { lat: 44.8154, lng: 20.4607 }; // fallback

  if (selectedRef) {
    const distanceKm = calculateDistance(selectedRef.lat, selectedRef.lng, recCoords.lat, recCoords.lng);
    const proximityBoost = Math.max(0, 50 - distanceKm * 2);
    ambientScore += proximityBoost;

    // E. Walking Distance Heuristic
    if (prefs.maxWalkingDistanceKm !== undefined && prefs.maxWalkingDistanceKm > 0) {
      if (distanceKm <= prefs.maxWalkingDistanceKm) {
        ambientScore += 30;
      } else {
        ambientScore -= 150;
      }
    }
  }

  score += ambientScore * secondaryScale;

  // 6. Editorial priority / featured boost (Small support)
  const priorityIds = ['1', '12', '9', '19', '81'];
  if (priorityIds.includes(rec.id)) {
    score += isCustom ? 1 : 5; // small editorial boost
  }

  return score;
}

export function getRankedRecommendations(recs: Recommendation[], prefs: UserPreferences): Recommendation[] {
  if (!recs || recs.length === 0) return [];
  const priorityIds = new Set<string>(['1', '12', '9', '19', '81']);

  const getBadgeWeight = (rec: Recommendation): number => {
    const bType = (rec.badge || '').toLowerCase();
    if (bType === 'platinum') return 3;
    if (bType === 'gold') return 2;
    if (bType === 'silver') return 1;
    return 0;
  };

  const compareScored = (
    a: Recommendation,
    b: Recommendation,
    scoreMap: Map<Recommendation, number>,
    badgeMap: Map<Recommendation, number>
  ): number => {
    const scoreA = scoreMap.get(a) ?? 0;
    const scoreB = scoreMap.get(b) ?? 0;
    if (Math.abs(scoreB - scoreA) > 0.001) {
      return scoreB - scoreA;
    }

    const badgeDiff = (badgeMap.get(b) ?? 0) - (badgeMap.get(a) ?? 0);
    if (badgeDiff !== 0) {
      return badgeDiff;
    }

    const isAFeatured = priorityIds.has(a.id) ? 1 : 0;
    const isBFeatured = priorityIds.has(b.id) ? 1 : 0;
    if (isBFeatured !== isAFeatured) {
      return isBFeatured - isAFeatured;
    }

    // Deterministic final ID tie-breaker ensures identical output regardless of catalogue input order
    const idA = String(a.id || '');
    const idB = String(b.id || '');
    if (idA !== idB) return idA < idB ? -1 : 1;
    return 0;
  };

  // Check if profile is in default uncalibrated state (before user explicitly customizes their Mood Orbit)
  const hasNoRatings = !prefs.ratings || Object.keys(prefs.ratings).length === 0;
  const isDefaultBudgetAndTime = prefs.budget === 100 && prefs.time === 24;
  const hasNoSelectedCategories = !prefs.selectedCategories || prefs.selectedCategories.length === 0;
  // If prefs.isCustomOrbit is explicitly provided, use it directly (App.tsx blends default budget=100 into orbitX=0.625)
  const isDefaultOrbit = prefs.isCustomOrbit !== undefined
    ? !prefs.isCustomOrbit
    : (prefs.orbitX === undefined || prefs.orbitY === undefined || (Math.abs(prefs.orbitX - 0.5) < 0.05 && Math.abs(prefs.orbitY - 0.5) < 0.05));

  const isDefault = hasNoRatings && isDefaultBudgetAndTime && hasNoSelectedCategories && isDefaultOrbit;

  if (isDefault) {
    const targetIds = ['1', '12', '9'];
    const targetIdSet = new Set<string>(targetIds);
    const targetRecs: Recommendation[] = [];
    const otherRecs: Recommendation[] = [];
    
    // Maintain the specific default first-impression order:
    // 1. Uvac Meanders ('1'), 2. Banjska Stena Viewpoint ('12'), 3. Wines from the Sands ('9')
    for (const id of targetIds) {
      const found = recs.find(r => r.id === id);
      if (found) {
        targetRecs.push(found);
      }
    }
    
    for (const r of recs) {
      if (!targetIdSet.has(r.id)) {
        otherRecs.push(r);
      }
    }

    // Precompute score and badge weight once per recommendation (O(N) instead of O(N log N))
    const scoreMap = new Map<Recommendation, number>();
    const badgeMap = new Map<Recommendation, number>();
    for (const r of otherRecs) {
      scoreMap.set(r, scoreRecommendation(r, prefs));
      badgeMap.set(r, getBadgeWeight(r));
    }

    const sortedOthers = [...otherRecs].sort((a, b) => compareScored(a, b, scoreMap, badgeMap));
    return [...targetRecs, ...sortedOthers];
  }

  // Precompute score and badge weight once per recommendation (O(N) instead of O(N log N))
  const scoreMap = new Map<Recommendation, number>();
  const badgeMap = new Map<Recommendation, number>();
  for (const r of recs) {
    scoreMap.set(r, scoreRecommendation(r, prefs));
    badgeMap.set(r, getBadgeWeight(r));
  }

  return [...recs].sort((a, b) => compareScored(a, b, scoreMap, badgeMap));
}
