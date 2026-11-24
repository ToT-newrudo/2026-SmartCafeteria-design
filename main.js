const API_URL = "https://script.googleusercontent.com/a/macros/reitaku.jp/echo?user_content_key=AUkAhnTkXC94s7YPmFKd7jqu9lQ-nKxwdXUFfulb_zLRDybNziTD_YoWIs43MLoTh1qKpmM7-08vEwKVflWuGrOV0N87Be_36a9vKdX5dSFb7XtDkeChs24EyeBYdTEQfyExv2hpehKxju4CkYC89lw_Cz_9VosvUGrQq_iN4fENr5YQUAt-6mdtRPYA4BqGyNLGb3Q-MF5rd0v3EXjJWFEUYIuaaW8_rzWdpQdqPns4eGmCav0pEjWlPHpxffeo0P1LQ0g4iknAYbfAuNKPZFL3cjkVaZzZsoRqpq0Ft7yN&lib=MAcJNVk75P0BPB0fKS9FwgvvOKwZvBrYP"; // 運用担当から共有された /exec URLに書き換え

const timeFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});
const chartTimeFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
});
const chartDateFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

let realtimeTimerId = null;
let occupancyChart = null;

async function fetchOccupancyData() {
  const statusEl = document.getElementById("status-indicator");
  
  try {
    const response = await fetch(API_URL, { 
      credentials: "omit", 
      cache: "no-store" 
    });
    
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    
    const data = await response.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("APIから有効なデータを取得できませんでした");
    }

    updateDashboard(data);

    statusEl.textContent = "更新完了";
    statusEl.className = "status active";
    statusEl.parentElement.classList.remove("error");

  } catch (error) {
    console.error("データ取得エラー:", error);
    statusEl.textContent = "通信エラー";
    statusEl.className = "status error";
    statusEl.parentElement.classList.add("error");
  } finally {
    setTimeout(fetchOccupancyData, 35000);
  }
}

function updateDashboard(data) {
  const occDisplay = document.getElementById("occupancy-display");
  const occNote = document.getElementById("occupancy-note");
  const waitTime = document.getElementById("wait-time");
  const countValue = occDisplay.parentElement;
  const occupancy = Number(data.estimated_occupancy);

  if (data.estimated_occupancy == null || !Number.isFinite(occupancy) || occupancy < 0) {
    occDisplay.textContent = "集計データなし";
    countValue.classList.add("is-null");
    occNote.textContent = "未更新、または当日通過データがありません";
    waitTime.textContent = "--";
  } else {
    occDisplay.textContent = String(occupancy);
    countValue.classList.remove("is-null");
    occNote.textContent = "";
    waitTime.textContent = String(Math.max(0, Math.floor(occupancy / 50 * 2)));
  }

  if (data.latest_event && data.latest_event.occurred_at) {
    const occurredAt = new Date(data.latest_event.occurred_at);
    if (Number.isNaN(occurredAt.getTime())) {
      document.getElementById("last-updated").textContent = "記録なし";
      document.getElementById("latest-camera").textContent = "--";
    } else {
      document.getElementById("last-updated").textContent = timeFormatter.format(occurredAt);
      const cameraName = Number(data.latest_event.camera_id) === 1 ? "さつき側" : "かえで側";
      const direction = data.latest_event.direction ? ` (${data.latest_event.direction})` : "";
      document.getElementById("latest-camera").textContent = `${cameraName}${direction}`;
    }
  } else {
    document.getElementById("last-updated").textContent = "記録なし";
    document.getElementById("latest-camera").textContent = "--";
  }

  startRealtimeCounter(data.delay_seconds);
}

function startRealtimeCounter(baseDelaySeconds) {
  const timeAgoEl = document.getElementById("time-ago");

  if (realtimeTimerId) {
    clearInterval(realtimeTimerId);
    realtimeTimerId = null;
  }

  const delaySeconds = Number(baseDelaySeconds);
  if (baseDelaySeconds == null || !Number.isFinite(delaySeconds) || delaySeconds < 0) {
    timeAgoEl.textContent = "";
    return;
  }

  const startLocalTime = Date.now();

  const updateCounter = () => {
    const elapsedSeconds = (Date.now() - startLocalTime) / 1000;
    const currentTotalDelay = Math.floor(delaySeconds + elapsedSeconds);
    timeAgoEl.textContent = `${currentTotalDelay}秒前`;
  };

  updateCounter();
  realtimeTimerId = setInterval(updateCounter, 1000);
}

function getJapanDateKey(date) {
  const parts = chartDateFormatter.formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getMinutesFromMidnight(date) {
  const parts = chartTimeFormatter.formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
  return values.hour * 60 + values.minute;
}

function showChartMessage(title, description) {
  document.getElementById("chart-empty-title").textContent = title;
  document.getElementById("chart-empty-description").textContent = description;
  document.getElementById("chart-empty").hidden = false;
  document.getElementById("chart-container").hidden = true;
  document.getElementById("chart-date").textContent = "";
}

async function loadOccupancyHistory() {
  try {
    const response = await fetch("data/history.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const history = await response.json();
    if (!Array.isArray(history)) {
      throw new Error("記録データの形式が正しくありません");
    }

    const records = history
      .filter((record) =>
        record &&
        typeof record.timestamp === "string" &&
        typeof record.occupancy === "number" &&
        Number.isFinite(record.occupancy) &&
        record.occupancy >= 0
      )
      .map((record) => ({ ...record, date: new Date(record.timestamp) }))
      .filter((record) =>
        !Number.isNaN(record.date.getTime()) &&
        getMinutesFromMidnight(record.date) >= 11 * 60 + 30 &&
        getMinutesFromMidnight(record.date) <= 13 * 60 + 30
      );

    if (records.length === 0) {
      if (occupancyChart) {
        occupancyChart.destroy();
        occupancyChart = null;
      }
      showChartMessage(
        "推移データはありません",
        "ランチタイムの記録がまだありません。記録が追加されるとグラフに表示されます。"
      );
      return;
    }

    const latestDate = records.reduce((latest, record) =>
      getJapanDateKey(record.date) > latest ? getJapanDateKey(record.date) : latest,
      ""
    );
    const latestDayRecords = records
      .filter((record) => getJapanDateKey(record.date) === latestDate)
      .sort((a, b) => a.date - b.date);
    const points = latestDayRecords.map((record) => ({
      x: getMinutesFromMidnight(record.date),
      y: record.occupancy
    }));

    document.getElementById("chart-empty").hidden = true;
    document.getElementById("chart-container").hidden = false;
    document.getElementById("chart-date").textContent = `${latestDate}の記録`;

    if (occupancyChart) {
      occupancyChart.data.datasets[0].data = points;
      occupancyChart.update();
      return;
    }

    const context = document.getElementById("occupancy-chart").getContext("2d");
    occupancyChart = new Chart(context, {
      type: "line",
      data: {
        datasets: [{
          label: "食堂内の人数",
          data: points,
          borderColor: "rgb(59, 130, 246)",
          backgroundColor: "rgba(59, 130, 246, 0.1)",
          borderWidth: 3,
          fill: true,
          tension: 0.4,
          pointRadius: 2,
          pointHitRadius: 10
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: "index",
          intersect: false
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) => {
                const minutes = items[0].parsed.x;
                return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
              },
              label: (context) => `${context.parsed.y} 人`
            }
          }
        },
        scales: {
          x: {
            type: "linear",
            min: 11 * 60 + 30,
            max: 13 * 60 + 30,
            ticks: {
              stepSize: 15,
              callback: (value) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`,
              font: { family: "'Noto Sans JP', sans-serif" }
            },
            grid: { display: false }
          },
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "人数 (人)",
              font: { family: "'Noto Sans JP', sans-serif" }
            },
            grid: { color: "rgba(0, 0, 0, 0.05)" },
            ticks: { font: { family: "'Noto Sans JP', sans-serif" } }
          }
        }
      }
    });
  } catch (error) {
    console.error("推移データの取得エラー:", error);
    showChartMessage(
      "推移データを読み込めませんでした",
      "時間をおいて再読み込みしてください。"
    );
  }
}

fetchOccupancyData();
loadOccupancyHistory();
setInterval(loadOccupancyHistory, 5 * 60 * 1000);