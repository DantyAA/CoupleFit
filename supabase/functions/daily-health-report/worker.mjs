import { diagnosticImage } from "./diagnostic-fixture.mjs";
import { reportSchema, systemPrompt } from "./schema.mjs";
import { buildReport, providerFailure } from "./report-rules.mjs";
function createReportHandler({ client, env, fetcher = fetch }) {
  const selectedProvider = env("DAILY_REPORT_PROVIDER") || "openai";
  const provider = ["openai", "deepseek"].includes(selectedProvider) ? selectedProvider : "unsupported";
  // Official compatible APIs only. Never reuse one provider's key at another host.
  const config = {
    openai: { key: "OPENAI_API_KEY", model: "gpt-6-luna", endpoint: "https://api.openai.com/v1/responses" },
    deepseek: { key: "DEEPSEEK_API_KEY", model: "deepseek-flash", endpoint: "https://api.deepseek.com/responses" }
  }[provider];
  const model = env(provider === "deepseek" ? "DEEPSEEK_REPORT_MODEL" : "DAILY_REPORT_MODEL") || config?.model;
  const reportModel = provider === "deepseek" ? "deepseek-v4-pro" : model;
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const rpc = async (name, args = {}) => {
    const { data, error } = await client.rpc(name, args);
    if (error) throw error;
    return data;
  };
  async function providerError(response) {
    return providerFailure(response.status, await response.json().catch(() => null));
  }
  async function cleanup() {
    const { data, error } = await client.from("cf_daily_photo_cleanup").select("path").order("created_at").limit(100);
    if (error) throw error;
    let removed = 0;
    for (const row of data || []) {
      if (await rpc("cf_daily_photo_referenced", { p_path: row.path })) continue;
      const { error: failure } = await client.storage.from("cf-meal-photos").remove([row.path]);
      if (failure) continue;
      const { error: finish } = await client.from("cf_daily_photo_cleanup").delete().eq("path", row.path);
      if (!finish) removed++;
    }
    return removed;
  }
  async function scaleEvidence(job, key) {
    const cached = job.energyEvidence;
    if (["weightKg","bodyFat","skeletalMuscle","water"].every(field=>Number.isFinite(cached?.[field]))) return [];
    const evidence = [];
    const prefix = job.user_id + '/' + job.day + '/weight/';
    for (const path of (job.tasks?.weight_photos || []).slice(0, 4)) {
      if (typeof path !== "string" || !path.startsWith(prefix)) continue;
      try {
        const { data: photo, error } = await client.storage.from("cf-meal-photos").download(path);
        if (error || !photo || !["image/jpeg", "image/png", "image/webp"].includes(photo.type) || photo.size > 8388608) continue;
        if (provider === "openai") {
          const bytes = new Uint8Array(await photo.arrayBuffer());
          let binary = "";
          for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
          evidence.push({type:"input_image",image_url:"data:"+photo.type+";base64,"+btoa(binary),detail:"high"});
          continue;
        }
        const form = new FormData();
        form.set("purpose", "text_recognition");
        form.set("file", photo, "scale." + {"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[photo.type]);
        const response = await fetcher("https://api.deepseek.com/v1/tools/ocr", {
          method:"POST", headers:{Authorization:"Bearer "+key}, body:form, signal:AbortSignal.timeout(15000)
        });
        if (!response.ok) continue;
        const data = await response.json();
        const text = (data.pages || []).map(page => page.text || "").join("\n").trim().slice(0,8000);
        if (text) evidence.push({ type:"input_text",text:JSON.stringify({scaleScreenshotOcr:text}) });
      } catch {
        // A single unreadable upload must not prevent the rest of the report.
      }
    }
    return evidence;
  }
  return async (request) => {
    if (request.method === "GET") return json({ configured: Boolean(config && env(config.key)), provider, model: model === config?.model ? reportModel : null, rule: 1 });
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    try {
      const authorized = await rpc("cf_daily_worker_authorized", { p_token: request.headers.get("x-report-worker-key") || "" });
      if (!authorized) return json({ error: "unauthorized" }, 401);
      if (!config) return json({ state: "unsupported_provider" }, 503);
      const key = env(config.key);
      if (!key) return json({ state: "missing_api_key" }, 503);
      if (model !== config.model && !(provider === "deepseek" && model === "deepseek-v4-pro")) return json({ state: "model_requires_budget_review" }, 503);
      const input = await request.json().catch(() => ({}));
      if (input.mode === "diagnostic") {
        const lease = await rpc("cf_daily_report_diagnostic_claim");
        if (!lease || !await rpc("cf_ai_reserve",{p_lease:lease})) return json({ state: "budget_or_disabled" }, 429);
        const response = await fetcher(config.endpoint, { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(45e3), body: JSON.stringify({ model: config.model, store: false, reasoning:{effort:"none"}, max_output_tokens: 512, input: [{role:"user", content:[{type:"input_text", text:"Read the large number in this synthetic test card. Return it as number; if unreadable return -1. Do not guess."},{type:"input_image", image_url:diagnosticImage, detail:"high"}]}], text: { format: { type: "json_schema", name: "synthetic_check", strict: true, schema: { type: "object", properties: { number: { type: "integer" } }, required: ["number"], additionalProperties: false } } } }) });
        if (!response.ok) return json({ state: "provider_error", status: response.status, code: (await providerError(response)).code }, 502);
        const value = await response.json();
        await rpc(provider==="openai"?"cf_ai_settle_luna":"cf_ai_settle",{p_lease:lease,p_input:value.usage?.input_tokens??null,p_output:value.usage?.output_tokens??null,...(provider==="openai"?{p_cached:value.usage?.input_tokens_details?.cached_tokens??0}:{})});
        const text = value.output?.flatMap((i) => i.content || []).filter((p) => p.type === "output_text").map((p) => p.text).join("");
        const ok = value.status === "completed" && JSON.parse(text || "null")?.number === 42;
        await client.from("cf_daily_ai_attempts").update({ input_tokens: value.usage?.input_tokens || 0, output_tokens: value.usage?.output_tokens || 0, response_id: value.id }).eq("lease", lease);
        return json({ state: ok ? "synthetic_vision_verified" : "invalid_response", provider, model }, ok ? 200 : 502);
      }
      await rpc("cf_daily_report_enqueue");
      const removed = await cleanup();
      const job = await rpc("cf_daily_report_claim");
      if (!job || job.blocked) return json({ state: job?.blocked || "idle", removed });
      const args = { p_user: job.user_id, p_day: job.day, p_lease: job.lease };
      let stage = "photos";
      try {
        const content = [{ type: "input_text", text: JSON.stringify({ day: job.day, member: job.member, tasks: { sleep: job.tasks?.sleep,sleepSessions:job.tasks?.sleep_sessions, meals: Object.fromEntries(Object.entries(job.tasks?.meal_entries || {}).map(([k, v]) => [k, { notes: v.notes, skipped: v.skipped, photoCount: v.photos?.length || 0 }])), activity: job.tasks?.activity, period: job.tasks?.period, condition: job.tasks?.condition }, history: job.history }) }];
        const scale = await scaleEvidence(job,key);
        content.push({
          type:"input_text",
          text:JSON.stringify({
            instruction:"根据全天文字记录、已有分析和可用体测截图证据生成日报。体测优先使用已明确的结构化数值，缺失项从本次截图证据读取。体脂率、体脂百分比、体脂肪率、Body Fat (%) 或位于百分比列的体脂肪都可作为体脂率标签，不能把脂肪量、BMI 或内脏脂肪等级当成体脂率。若 OCR 将标签与数值分行，核对同一行组及单位后提取。冲突或无法确认的字段留空。分析必须引用当天具体事实。睡眠有明确时段就分析时间及完整性，缺少睡眠质量不等于没有睡眠证据；仅在无法判断该项时用 review，并说明缺哪项事实。",
            mealAnalysis:job.mealEnergy||[],
            expenditure:job.energyEvidence||null
          })
        });
        content.push(...scale);
        stage = "provider";
        const response = await fetcher(config.endpoint, { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(9e4), body: JSON.stringify({ model:reportModel, store: false, reasoning:{effort:"none"}, max_output_tokens: 3500, instructions: systemPrompt, input: [{ role: "user", content }], text: { format: { type: "json_schema", name: "couplefit_daily_report", strict: true, schema: reportSchema } } }) });
        if (!response.ok) {
          const failure = await providerError(response);
          throw Object.assign(Error(failure.jobCode), { retry: failure.retry });
        }
        const body = await response.json();
        await rpc(reportModel==="gpt-6-luna"?"cf_ai_settle_luna":reportModel==="deepseek-v4-pro"?"cf_ai_settle_report_pro":"cf_ai_settle",{p_lease:job.lease,p_input:body.usage?.input_tokens??null,p_output:body.usage?.output_tokens??null,...(reportModel==="gpt-6-luna"?{p_cached:body.usage?.input_tokens_details?.cached_tokens??0}:{})});
        if (body.status !== "completed") throw Object.assign(Error("incomplete_response"), { retry: false });
        const output = body.output?.flatMap((item) => item.content || []).filter((part) => part.type === "output_text").map((part) => part.text).join("");
        stage = "analysis";
        let analysis;
        try { analysis = JSON.parse(output || "null"); } catch { throw Error("invalid_analysis"); }
        if (analysis && typeof analysis === "object" && !Array.isArray(analysis)) {
          analysis.meals = [];
          if(analysis.judgment?.activity&&!job.tasks?.activity?.trim())analysis.judgment.activity={score:null,basis:"当天没有填写运动或恢复记录，该项不计分。"};
          const cached = job.energyEvidence;
          const measured = scale.length && analysis.measurement ? analysis.measurement :
            {weight:null,unit:null,bodyFat:null,skeletalMuscle:null,water:null,confidence:0};
          analysis.measurement = {...measured,
            ...(Number.isFinite(cached?.weightKg) ? {weight:cached.weightKg,unit:"kg"} : {}),
            ...(Number.isFinite(cached?.bodyFat) ? {bodyFat:cached.bodyFat} : {}),
            ...(Number.isFinite(cached?.skeletalMuscle) ? {skeletalMuscle:cached.skeletalMuscle} : {}),
            ...(Number.isFinite(cached?.water) ? {water:cached.water} : {}),
            confidence: typeof measured.confidence==="number"?Math.min(measured.confidence,.84):0
          };
          if (!job.mealEnergy?.length && analysis.answers) analysis.answers.nutrition = "review";
          if (!job.mealEnergy?.length && analysis.reasons) analysis.reasons.nutrition = "暂无可用的逐餐图像识别结果。";

        }
        const report = buildReport(job, analysis);
        report.mealEnergy=job.mealEnergy||[];
        report.weightPhotoCount=job.tasks?.weight_photos?.length||0;
        report.model=reportModel;
        if(job.energyEvidence||report.measurement.weight!=null)report.energyExpenditure={...job.energyEvidence,weightKg:report.measurement.weight==null?job.energyEvidence?.weightKg:report.measurement.weight*(report.measurement.unit==='jin'?.5:1),activityRecorded:!!job.tasks?.activity?.trim()};
        stage = "save";
        await rpc("cf_daily_report_finish", { ...args, p_report: report, p_input: body.usage?.input_tokens || 0, p_output: body.usage?.output_tokens || 0, p_response: body.id });
        return json({ state: report.needsReview ? "needs_review" : "ready", removed: removed + await cleanup() });
      } catch (error) {
        const e = error;
        const code = /^(provider_\d+|provider_quota|invalid_analysis|invalid_photo_type|image_limit|invalid_photo_owner|incomplete_response)$/.test(e.message || "") ? e.message : "processing_" + stage;
        await rpc("cf_daily_report_fail", { ...args, p_code: code, p_retry: e.retry === true || e.message === "invalid_analysis" || ["TimeoutError", "AbortError", "TypeError"].includes(e.name || "") });
        return json({ state: "deferred", code }, 202);
      }
    } catch {
      return json({ error: "worker_unavailable" }, 503);
    }
  };
}
export {
  createReportHandler
};
