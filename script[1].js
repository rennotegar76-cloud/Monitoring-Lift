// Dashboard script: fetch telemetry from ThingBoard and plot with Chart.js
let chart = null;
let intervalId = null;

function setStatus(msg, err=false){
  const st = document.getElementById('status');
  st.textContent = msg;
  st.style.color = err ? 'crimson' : '';
}

function createChart(labels=[], datasets=[{label:'value',data:[]}]){
  const ctx = document.getElementById('telemetryChart').getContext('2d');
  if(chart) chart.destroy();
  chart = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { display: true },
        y: { display: true }
      }
    }
  });
}

function updateLatestValues(obj){
  const el = document.getElementById('latestValues');
  el.innerHTML = '';
  for(const k of Object.keys(obj)){
    const v = obj[k];
    const div = document.createElement('div');
    div.className = 'item';
    div.innerHTML = `<strong>${k}</strong><span>${v}</span>`;
    el.appendChild(div);
  }
}

async function fetchTelemetryOnce(){
  const server = document.getElementById('tbServer').value.trim();
  const deviceId = document.getElementById('deviceId').value.trim();
  const token = document.getElementById('accessToken').value.trim();
  const keys = document.getElementById('keys').value.trim();

  if(!server || !deviceId || !token || !keys){
    setStatus('Missing server / device id / token / keys', true);
    return;
  }

  setStatus('Fetching...');
  try{
    const endpoint = `${server.replace(/\/+$/,'')}/api/plugins/telemetry/DEVICE/${deviceId}/values/timeseries?keys=${encodeURIComponent(keys)}`;
    const resp = await fetch(endpoint, {
      headers: { 'Content-Type':'application/json', 'X-Authorization': token }
    });
    if(!resp.ok){
      const t = await resp.text();
      throw new Error('HTTP '+resp.status+': '+t);
    }
    const data = await resp.json();
    // data example: { "temperature":[{"ts":162..., "value":"24.5"}, ...], "humidity":[ ... ] }
    // choose first key to plot
    const firstKey = Object.keys(data)[0];
    const series = data[firstKey] || [];
    // sort by timestamp asc
    series.sort((a,b)=>a.ts - b.ts);
    const labels = series.map(s => new Date(s.ts).toLocaleTimeString());
    const values = series.map(s => Number(s.value));

    createChart(labels, [{label:firstKey, data: values, fill:false}]);
    const latestObj = {};
    for(const k of Object.keys(data)){
      const arr = data[k];
      latestObj[k] = arr.length ? arr[arr.length-1].value : '—';
    }
    updateLatestValues(latestObj);
    setStatus('Fetched '+(series.length)+' points for '+firstKey);
  }catch(err){
    console.error(err);
    setStatus('Error: '+err.message, true);
  }
}

document.getElementById('btnFetch').addEventListener('click', fetchTelemetryOnce);

document.getElementById('btnStart').addEventListener('click', ()=>{
  if(intervalId) return;
  fetchTelemetryOnce();
  intervalId = setInterval(fetchTelemetryOnce, 5000);
  document.getElementById('btnStart').disabled = true;
  document.getElementById('btnStop').disabled = false;
  setStatus('Auto fetching every 5s');
});

document.getElementById('btnStop').addEventListener('click', ()=>{
  if(intervalId) clearInterval(intervalId);
  intervalId = null;
  document.getElementById('btnStart').disabled = false;
  document.getElementById('btnStop').disabled = true;
  setStatus('Auto stopped');
});

// Initialize empty chart
createChart([], [{label:'value', data:[]}]);
