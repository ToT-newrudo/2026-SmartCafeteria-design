const API_URL = "https://script.googleusercontent.com/a/macros/reitaku.jp/echo?user_content_key=AUkAhnTkXC94s7YPmFKd7jqu9lQ-nKxwdXUFfulb_zLRDybNziTD_YoWIs43MLoTh1qKpmM7-08vEwKVflWuGrOV0N87Be_36a9vKdX5dSFb7XtDkeChs24EyeBYdTEQfyExv2hpehKxju4CkYC89lw_Cz_9VosvUGrQq_iN4fENr5YQUAt-6mdtRPYA4BqGyNLGb3Q-MF5rd0v3EXjJWFEUYIuaaW8_rzWdpQdqPns4eGmCav0pEjWlPHpxffeo0P1LQ0g4iknAYbfAuNKPZFL3cjkVaZzZsoRqpq0Ft7yN&lib=MAcJNVk75P0BPB0fKS9FwgvvOKwZvBrYP"; // 運用担当から共有された /exec URLに書き換え

const timeFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});

let realtimeTimerId = null;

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

fetchOccupancyData();