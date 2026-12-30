import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { CountUp, Reveal } from '../components/animation';
import { LineChart } from '../components/charts/LineChart';
import { VolBar } from '../components/charts/VolBar';
import { Header } from '../components/Header';
import { DayDetail } from '../components/progress/DayDetail';
import { WeekDays } from '../components/progress/WeekDays';
import { DAY_NAMES } from '../constants';
import { benchSeries, countPRs, weekFinished, weekPlanned, weekVolume } from '../domain/stats';
import { styles } from '../styles';
import { colors } from '../theme';
import { fmtInt, kgText } from '../utils/format';

export function Progress({ active, weeks, todayIdx, streak, letter, photo, onAvatar }) {
  const curI = weeks.length - 1;
  const [selW, setSelW] = useState(curI);
  const [selD, setSelD] = useState(todayIdx);
  // jump back to the current week and day when the calendar moves
  const [shownFor, setShownFor] = useState(`${weeks.length}:${todayIdx}`);
  if (shownFor !== `${weeks.length}:${todayIdx}`) {
    setShownFor(`${weeks.length}:${todayIdx}`);
    setSelW(weeks.length - 1);
    setSelD(todayIdx);
  }

  const startI = Math.max(0, weeks.length - 8);
  const shown = weeks.slice(startI);
  const series = benchSeries(weeks);
  const shownSeries = series.slice(startI).map((v) => (v === null ? 0 : v));
  const vols = shown.map(weekVolume);
  const maxVol = Math.max(1, ...vols);
  const week = weeks[selW];
  const first = series.find((v) => v !== null);
  const last = series[series.length - 1];
  const gain = first !== undefined && last !== null ? last - first : 0;
  const prs = countPRs(series);
  const prevB = selW > 0 ? series[selW - 1] : null;
  const thisB = series[selW];
  const delta = prevB !== null && thisB !== null ? thisB - prevB : null;

  const pickWeek = (i) => {
    const wi = startI + i;
    setSelW(wi);
    setSelD(wi === curI ? todayIdx : 0);
  };

  return (
    <>
      <Header
        kicker={`${DAY_NAMES[todayIdx]} · Week ${weeks[curI].n}`}
        title="Progress"
        letter={letter}
        photo={photo}
        onAvatar={onAvatar}
        active={active}
      />
      <Reveal active={active} delay={80} style={styles.big}>
        <Text style={styles.bigLabel}>BENCH PRESS · {weeks.length} WEEKS</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' }}>
          <CountUp
            value={gain}
            active={active}
            prefix={gain >= 0 ? '+' : ''}
            suffix=" kg"
            format={(n) => kgText(n)}
            style={styles.bigNumber}
          />
          <Text style={[styles.bigSmall, { marginLeft: 10 }]}>
            {first !== undefined ? kgText(first) : '–'} → {last !== null ? kgText(last) : '–'} kg
          </Text>
        </View>
      </Reveal>

      <Reveal active={active} delay={150}>
        <Text style={styles.tapHint}>
          Tap a week to see everything you did. Weeks 1-5 are sample history until you log your own.
        </Text>
        <LineChart
          active={active}
          labels={shown.map((w) => `W${w.n}`)}
          values={shownSeries}
          sel={selW - startI}
          onSelect={pickWeek}
        />
      </Reveal>

      <Reveal active={active} delay={220} style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={styles.exerciseName}>Weekly volume</Text>
          <Text style={styles.limeSmall}>KG LIFTED</Text>
        </View>
        <View style={styles.volumeBarRow}>
          {shown.map((w, i) => (
            <VolBar
              key={w.n}
              pct={(vols[i] / maxVol) * 100}
              label={`W${w.n}`}
              top={vols[i] ? `${(vols[i] / 1000).toFixed(1)}k` : '0'}
              sel={startI + i === selW}
              active={active}
              delay={i * 90}
              onPress={() => pickWeek(i)}
            />
          ))}
        </View>
      </Reveal>

      <Reveal active={active} delay={290} style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={styles.exerciseName}>Week {week.n}</Text>
          <Text style={styles.limeSmall}>
            {weekFinished(week)} OF {weekPlanned(week)} DONE
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryValue}>{fmtInt(weekVolume(week))}</Text>
            <Text style={styles.summaryLabel}>KG VOLUME</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryValue}>{thisB === null ? '–' : kgText(thisB)}</Text>
            <Text style={styles.summaryLabel}>BENCH BEST</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text
              style={[
                styles.summaryValue,
                delta !== null && delta > 0 && { color: colors.lime },
                delta !== null && delta < 0 && { color: colors.red },
              ]}
            >
              {delta === null ? '–' : `${delta > 0 ? '+' : ''}${kgText(delta)}`}
            </Text>
            <Text style={styles.summaryLabel}>VS LAST WEEK</Text>
          </View>
        </View>
        <Text style={styles.tapHint}>Tap a day to see what happened</Text>
        <WeekDays
          active={active}
          week={week}
          isCurrent={selW === curI}
          todayIdx={todayIdx}
          sel={selD}
          onSelect={setSelD}
        />
      </Reveal>

      <Reveal active={active} delay={350} style={{ marginBottom: 14 }}>
        <DayDetail week={week} idx={selD} isCurrent={selW === curI} todayIdx={todayIdx} />
      </Reveal>

      <Reveal active={active} delay={410} style={styles.twoColumns}>
        <View style={styles.mini}>
          <Text style={styles.miniLabel}>PRS</Text>
          <CountUp value={prs} active={active} style={styles.miniValue} />
        </View>
        <View style={styles.mini}>
          <Text style={styles.miniLabel}>STREAK</Text>
          <CountUp value={streak} active={active} suffix=" days" style={styles.miniValue} />
        </View>
      </Reveal>
    </>
  );
}
