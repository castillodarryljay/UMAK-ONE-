import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActiveWeatherAdvisory,
  classifyHeatIndexLevel,
  describeWmoWeatherCode,
  formatManilaHourLabel,
  isSafeWeatherAdvisoryUrl,
  parseOpenMeteoToUmakWeather,
  parseWeatherAdvisoryRss,
} from './umakWeather';

test('describeWmoWeatherCode maps clear, rain, drizzle, and thunderstorm codes', () => {
  assert.equal(describeWmoWeatherCode(0, true).iconKind, 'sun');
  assert.equal(describeWmoWeatherCode(0, false).label, 'Clear Night');
  assert.equal(describeWmoWeatherCode(53, true).iconKind, 'drizzle');
  assert.equal(describeWmoWeatherCode(65, true).severity, 'warning');
  assert.equal(describeWmoWeatherCode(95, true).iconKind, 'thunderstorm');
  assert.equal(describeWmoWeatherCode(95, true).severity, 'danger');
});

test('classifyHeatIndexLevel follows official PAGASA heat index thresholds', () => {
  assert.equal(classifyHeatIndexLevel(26.4).level, 'normal');
  assert.equal(classifyHeatIndexLevel(27).level, 'caution');
  assert.equal(classifyHeatIndexLevel(32.9).level, 'caution');
  assert.equal(classifyHeatIndexLevel(33).level, 'extreme-caution');
  assert.equal(classifyHeatIndexLevel(41.9).level, 'extreme-caution');
  assert.equal(classifyHeatIndexLevel(42).level, 'danger');
  assert.equal(classifyHeatIndexLevel(51.9).level, 'danger');
  assert.equal(classifyHeatIndexLevel(52).level, 'extreme-danger');
});

test('formatManilaHourLabel formats ISO local timestamps into 12-hour PHT labels', () => {
  assert.equal(formatManilaHourLabel('2026-12-22T00:00'), '12 AM');
  assert.equal(formatManilaHourLabel('2026-12-22T08:00'), '8 AM');
  assert.equal(formatManilaHourLabel('2026-12-22T12:00'), '12 PM');
  assert.equal(formatManilaHourLabel('2026-12-22T15:30'), '3 PM');
});

test('parseOpenMeteoToUmakWeather normalizes live snapshot, 12h hourly, 5d daily, and advisory', () => {
  const payload = parseOpenMeteoToUmakWeather(
    {
      current: {
        time: '2026-12-22T14:00',
        temperature_2m: 31.4,
        apparent_temperature: 36.8,
        relative_humidity_2m: 72,
        precipitation: 0,
        rain: 0,
        weather_code: 2,
        cloud_cover: 45,
        wind_speed_10m: 9.2,
        wind_gusts_10m: 16.5,
        is_day: 1,
      },
      hourly: {
        time: [
          '2026-12-22T13:00',
          '2026-12-22T14:00',
          '2026-12-22T15:00',
          '2026-12-22T16:00',
        ],
        temperature_2m: [31, 31.4, 30.8, 29.9],
        apparent_temperature: [36, 36.8, 35.5, 34],
        precipitation_probability: [10, 20, 35, 50],
        precipitation: [0, 0, 0.2, 0.4],
        weather_code: [2, 2, 3, 61],
      },
      daily: {
        time: ['2026-12-22', '2026-12-23'],
        weather_code: [2, 95],
        temperature_2m_max: [32.1, 30.4],
        temperature_2m_min: [25.2, 24.8],
        apparent_temperature_max: [37.4, 34.1],
        precipitation_probability_max: [50, 85],
        precipitation_sum: [1.2, 18.4],
        uv_index_max: [8.5, 6.2],
        wind_speed_10m_max: [14.2, 22.1],
      },
    },
    'open-meteo-live',
    'Open-Meteo'
  );

  assert.ok(payload);
  assert.equal(payload.current.temperatureC, 31.4);
  assert.equal(payload.current.heatIndexC, 36.8);
  assert.equal(payload.hourly.length, 3);
  assert.equal(payload.hourly[0].hourLabel, 'Now');
  assert.equal(payload.hourly[1].hourLabel, '3 PM');
  assert.equal(payload.daily.length, 2);
  assert.equal(payload.daily[0].dayLabel, 'Today');
  assert.equal(payload.advisory.heatLevel, 'extreme-caution');
  assert.equal(payload.advisory.severity, 'warning');
});

test('buildActiveWeatherAdvisory prioritizes active thunderstorms over heat caution', () => {
  const advisory = buildActiveWeatherAdvisory(
    {
      time: '2026-12-22T15:00',
      temperatureC: 28,
      heatIndexC: 34,
      humidityPct: 86,
      precipitationMm: 10.2,
      rainMm: 10.2,
      weatherCode: 95,
      conditionLabel: 'Thunderstorm',
      conditionLabelFil: 'Pagkidlat at Pag-ulan',
      iconKind: 'thunderstorm',
      cloudCoverPct: 98,
      windSpeedKmh: 24,
      windGustsKmh: 38,
      isDay: true,
    },
    []
  );
  assert.equal(advisory.severity, 'danger');
  assert.equal(advisory.badgeLabel, 'Storm Watch');
});

test('isSafeWeatherAdvisoryUrl blocks unsafe schemes and local/private hosts', () => {
  assert.equal(isSafeWeatherAdvisoryUrl('https://www.pagasa.dost.gov.ph/'), true);
  assert.equal(isSafeWeatherAdvisoryUrl('https://news.google.com/rss/articles/abc123'), true);
  assert.equal(isSafeWeatherAdvisoryUrl('javascript:alert(1)'), false);
  assert.equal(isSafeWeatherAdvisoryUrl('http://localhost:3000/api/weather'), false);
  assert.equal(isSafeWeatherAdvisoryUrl('http://192.168.1.1/status'), false);
});

test('parseWeatherAdvisoryRss filters noise, deduplicates, classifies severity, and sorts newest first', () => {
  const xml = `
    <rss><channel>
      <item>
        <title>PAGASA warns of 'extreme caution' heat index across Metro Manila - GMA Network</title>
        <link>https://news.google.com/rss/articles/111</link>
        <pubDate>Sat, 19 Dec 2026 11:26:48 GMT</pubDate>
        <source url="https://www.gmanetwork.com">GMA Network</source>
      </item>
      <item>
        <title>PAGASA weather update today - Facebook</title>
        <link>https://news.google.com/rss/articles/222</link>
        <pubDate>Sun, 20 Dec 2026 08:00:00 GMT</pubDate>
        <source url="https://www.facebook.com">Facebook</source>
      </item>
      <item>
        <title>Class suspension announced in Makati and Taguig due to heavy rainfall advisory - Inquirer.net</title>
        <description>&lt;a href="https://news.google.com/rss/articles/333"&gt;Class suspension announced in Makati and Taguig due to heavy rainfall advisory&lt;/a&gt; Inquirer.net</description>
        <link>https://news.google.com/rss/articles/333</link>
        <pubDate>Mon, 21 Dec 2026 05:00:00 GMT</pubDate>
        <source url="https://newsinfo.inquirer.net">Inquirer.net</source>
      </item>
      <item>
        <title>Class suspension announced in Makati and Taguig due to heavy rainfall advisory - Inquirer.net</title>
        <link>https://news.google.com/rss/articles/334</link>
        <pubDate>Mon, 21 Dec 2026 04:00:00 GMT</pubDate>
        <source url="https://newsinfo.inquirer.net">Inquirer.net</source>
      </item>
      <item>
        <title>Celebrity basketball finals ticket schedule released today - Sports Daily</title>
        <link>https://news.google.com/rss/articles/444</link>
        <pubDate>Tue, 22 Dec 2026 01:00:00 GMT</pubDate>
        <source url="https://example.com">Sports Daily</source>
      </item>
    </channel></rss>
  `;

  const parsed = parseWeatherAdvisoryRss(xml, 6);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].severity, 'danger');
  assert.equal(parsed[0].sourceLabel, 'Inquirer.net');
  assert.equal(parsed[1].severity, 'warning');
  assert.equal(parsed[1].sourceLabel, 'GMA Network');
  assert.ok(!parsed[0].title.endsWith(' - Inquirer.net'));
  assert.ok(parsed[0].summary.includes('Live weather & public advisory update'));
});
