import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useTokenPrice } from '../../hooks/useTokenPrice';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { formatPrice, formatPercentage, formatTokenAmount } from '../../utils/format';
import { TOKEN_SYMBOL } from '../../utils/constants';
import type { TimeRange } from '../../types/market';

const CHART_HEIGHT = 200;

const TIME_RANGES: { label: string; value: TimeRange }[] = [
  { label: '1H', value: '1h' },
  { label: '24H', value: '24h' },
  { label: '7D', value: '7d' },
  { label: '30D', value: '30d' },
];

export default function MarketScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const chartWidth = screenWidth - 64;
  const {
    currentPrice,
    priceChange24h,
    volume24h,
    liquidity,
    priceHistory,
    timeRange,
    isLoading,
    setTimeRange,
    refreshPrice,
  } = useTokenPrice();

  // Memoize chart points to avoid recalculating on every render
  const chartData = useMemo(() => {
    if (priceHistory.length < 2) return null;

    const prices = priceHistory.map((p) => p.price);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    // If all prices are the same, create a ±5% range so the line appears centered
    const priceRange = maxPrice - minPrice > 0
      ? maxPrice - minPrice
      : (maxPrice || 1) * 0.1;
    const adjustedMin = maxPrice - minPrice > 0 ? minPrice : minPrice - priceRange / 2;

    // Downsample to max 80 points for performance
    const maxPoints = 80;
    const step = priceHistory.length > maxPoints ? Math.ceil(priceHistory.length / maxPoints) : 1;
    const sampled = priceHistory.filter((_, i) => i % step === 0 || i === priceHistory.length - 1);

    const points = sampled.map((point, index) => ({
      x: (index / (sampled.length - 1)) * chartWidth,
      y: CHART_HEIGHT - ((point.price - adjustedMin) / priceRange) * (CHART_HEIGHT - 20),
      price: point.price,
    }));

    return { points, minPrice, maxPrice };
  }, [priceHistory, chartWidth]);

  // Simple line chart
  const renderChart = () => {
    if (!chartData) {
      return (
        <View style={styles.chartPlaceholder}>
          <Text style={styles.chartPlaceholderText}>No data available</Text>
        </View>
      );
    }

    const { points, minPrice, maxPrice } = chartData;

    return (
      <View style={styles.chartContainer}>
        {/* Price labels */}
        <View style={styles.chartLabels}>
          <Text style={styles.chartLabel}>{formatPrice(maxPrice)}</Text>
          <Text style={styles.chartLabel}>{formatPrice((maxPrice + minPrice) / 2)}</Text>
          <Text style={styles.chartLabel}>{formatPrice(minPrice)}</Text>
        </View>

        {/* Data points */}
        <View style={[styles.chartArea, { height: CHART_HEIGHT }]}>
          {points.map((point, index) => {
            if (index === 0) return null;
            const lineColor = priceChange24h >= 0 ? '#00CE6D' : '#D63031';
            return (
              <View
                key={index}
                style={[
                  styles.chartDot,
                  {
                    left: point.x - 2,
                    top: point.y - 2,
                    backgroundColor: lineColor,
                  },
                ]}
              />
            );
          })}

          {/* Current price dot at the end */}
          {points.length > 0 && (
            <View
              style={[
                styles.chartDot,
                {
                  left: points[points.length - 1].x - 4,
                  top: points[points.length - 1].y - 4,
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: priceChange24h >= 0 ? '#00CE6D' : '#D63031',
                },
              ]}
            />
          )}

          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
            <View
              key={ratio}
              style={[styles.gridLine, { top: ratio * CHART_HEIGHT }]}
            />
          ))}
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Price Header */}
      <Card style={styles.priceCard}>
        <View style={styles.tokenHeader}>
          <Text style={styles.tokenName}>{TOKEN_SYMBOL}</Text>
          <Badge
            text={formatPercentage(priceChange24h)}
            variant={priceChange24h >= 0 ? 'success' : 'error'}
          />
        </View>
        <Text style={styles.priceMain}>{formatPrice(currentPrice)}</Text>
      </Card>

      {/* Chart */}
      <Card title="Price Chart">
        {/* Time Range Selector */}
        <View style={styles.timeRangeRow}>
          {TIME_RANGES.map(({ label, value }) => (
            <TouchableOpacity
              key={value}
              style={[
                styles.timeRangeBtn,
                timeRange === value && styles.timeRangeBtnActive,
              ]}
              onPress={() => setTimeRange(value)}
            >
              <Text
                style={[
                  styles.timeRangeText,
                  timeRange === value && styles.timeRangeTextActive,
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {isLoading ? (
          <LoadingSpinner text="Loading chart..." />
        ) : (
          renderChart()
        )}
      </Card>

      {/* Market Stats */}
      <Card title="Market Stats">
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>24h Volume</Text>
          <Text style={styles.statValue}>${formatTokenAmount(volume24h)}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Liquidity</Text>
          <Text style={styles.statValue}>${formatTokenAmount(liquidity)}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>1h Change</Text>
          <Text
            style={[
              styles.statValue,
              { color: priceChange24h >= 0 ? '#00CE6D' : '#D63031' },
            ]}
          >
            {formatPercentage(priceChange24h)}
          </Text>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117' },
  content: { padding: 16, paddingBottom: 32 },
  priceCard: { alignItems: 'center', paddingVertical: 24 },
  tokenHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  tokenName: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  priceMain: { fontSize: 36, fontWeight: '800', color: '#FFFFFF' },
  timeRangeRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  timeRangeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#2D3436',
    alignItems: 'center',
  },
  timeRangeBtnActive: { backgroundColor: '#6C5CE7' },
  timeRangeText: { color: '#636E72', fontSize: 13, fontWeight: '600' },
  timeRangeTextActive: { color: '#FFFFFF' },
  chartContainer: { marginTop: 8 },
  chartLabels: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'space-between',
    zIndex: 1,
  },
  chartLabel: { fontSize: 10, color: '#636E72' },
  chartArea: { position: 'relative', overflow: 'hidden' },
  chartDot: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(99, 110, 114, 0.2)',
  },
  chartPlaceholder: {
    height: CHART_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chartPlaceholderText: { color: '#636E72', fontSize: 14 },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3436',
  },
  statLabel: { fontSize: 14, color: '#636E72' },
  statValue: { fontSize: 14, color: '#FFFFFF', fontWeight: '600' },
});
