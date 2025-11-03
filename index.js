// Import instrument.js first!
import './instrument.js';

import express from 'express';
import { trace } from '@opentelemetry/api';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Get tracer
const tracer = trace.getTracer('book-recommendation-service', '1.0.0');

// Helper to simulate async operations
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Simulate database query
async function getUserProfile(userId) {
  return tracer.startActiveSpan('getUserProfile', async (span) => {
    span.setAttribute('db.system', 'postgresql');
    span.setAttribute('db.operation', 'SELECT');
    span.setAttribute('user.id', userId);

    await delay(50);

    const profile = {
      userId,
      name: 'Alice Johnson',
      preferences: ['fiction', 'mystery', 'sci-fi']
    };

    span.end();
    return profile;
  });
}

// Simulate reading history query with nested operation
async function getReadingHistory(userId) {
  return tracer.startActiveSpan('getReadingHistory', async (span) => {
    span.setAttribute('db.system', 'postgresql');
    span.setAttribute('db.operation', 'SELECT');
    span.setAttribute('user.id', userId);

    await delay(60);

    const history = [
      { bookId: 101, title: 'The Great Gatsby', rating: 5 },
      { bookId: 102, title: '1984', rating: 4 },
      { bookId: 103, title: 'To Kill a Mockingbird', rating: 5 }
    ];

    // Nested operation
    const filtered = await tracer.startActiveSpan('filterRecentBooks', async (childSpan) => {
      childSpan.setAttribute('books.count', history.length);
      await delay(20);
      const recent = history.slice(0, 2);
      childSpan.setAttribute('books.filtered_count', recent.length);
      childSpan.end();
      return recent;
    });

    span.end();
    return filtered;
  });
}

// Simulate ML API call with nested operations
async function fetchRecommendations(profile, history) {
  return tracer.startActiveSpan('fetchRecommendations', async (span) => {
    span.setAttribute('ml.model', 'book-recommender-v2');
    span.setAttribute('user.preferences', profile.preferences.join(','));

    // Nested: Call ML model
    const mlResponse = await tracer.startActiveSpan('callMLModel', async (childSpan) => {
      childSpan.setAttribute('http.method', 'POST');
      childSpan.setAttribute('http.url', 'https://ml-api.example.com/recommend');
      childSpan.setAttribute('http.status_code', 200);

      await delay(120);

      childSpan.end();
      return {
        recommendations: [
          { bookId: 201, title: 'Project Hail Mary', score: 0.95 },
          { bookId: 202, title: 'The Midnight Library', score: 0.89 },
          { bookId: 203, title: 'Klara and the Sun', score: 0.87 }
        ]
      };
    });

    // Nested: Parse response
    const parsed = await tracer.startActiveSpan('parseMLResponse', async (childSpan) => {
      childSpan.setAttribute('recommendations.count', mlResponse.recommendations.length);
      await delay(15);
      childSpan.end();
      return mlResponse.recommendations;
    });

    span.end();
    return parsed;
  });
}

// Simulate parallel warehouse checks
async function checkBookAvailability(bookIds) {
  return tracer.startActiveSpan('checkBookAvailability', async (span) => {
    span.setAttribute('books.count', bookIds.length);

    // Parallel warehouse checks
    const checks = await Promise.all([
      tracer.startActiveSpan('checkWarehouse1', async (s) => {
        s.setAttribute('warehouse.id', 'US-EAST-1');
        await delay(40);
        s.end();
        return { warehouse: 'US-EAST-1', available: 2 };
      }),
      tracer.startActiveSpan('checkWarehouse2', async (s) => {
        s.setAttribute('warehouse.id', 'US-WEST-1');
        await delay(45);
        s.end();
        return { warehouse: 'US-WEST-1', available: 3 };
      }),
      tracer.startActiveSpan('checkWarehouse3', async (s) => {
        s.setAttribute('warehouse.id', 'EU-CENTRAL-1');
        await delay(50);
        s.end();
        return { warehouse: 'EU-CENTRAL-1', available: 1 };
      })
    ]);

    const totalAvailable = checks.reduce((sum, c) => sum + c.available, 0);
    span.setAttribute('books.total_available', totalAvailable);

    span.end();
    return checks;
  });
}

// Simulate cache operation
async function cacheResults(userId, recommendations) {
  return tracer.startActiveSpan('cacheResults', async (span) => {
    span.setAttribute('cache.system', 'redis');
    span.setAttribute('cache.key', `recommendations:${userId}`);
    span.setAttribute('cache.ttl', 3600);

    await delay(25);

    span.end();
  });
}

// Main endpoint
app.post('/recommend', async (req, res) => {
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    // Get user profile
    const profile = await getUserProfile(userId);

    // Get reading history
    const history = await getReadingHistory(userId);

    // Fetch ML recommendations
    const recommendations = await fetchRecommendations(profile, history);

    // Check availability in parallel
    const bookIds = recommendations.map(r => r.bookId);
    const availability = await checkBookAvailability(bookIds);

    // Cache results
    await cacheResults(userId, recommendations);

    // Combine results
    const results = recommendations.map(rec => ({
      ...rec,
      availability: availability.reduce((sum, a) => sum + a.available, 0)
    }));

    res.json({
      userId,
      userName: profile.name,
      recommendations: results
    });

  } catch (error) {
    console.error('Error generating recommendations:', error);
    res.status(500).json({ error: 'Failed to generate recommendations' });
  }
});

app.listen(PORT, () => {
  console.log(`Book Recommendation Service running on http://localhost:${PORT}`);
  console.log(`Try: curl -X POST http://localhost:${PORT}/recommend -H "Content-Type: application/json" -d '{"userId": "user123"}'`);
});
