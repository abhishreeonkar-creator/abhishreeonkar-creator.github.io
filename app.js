import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { marked } from "https://esm.sh/marked@15.0.7";
import DOMPurify from "https://esm.sh/dompurify@3.2.6";

const config = window.BLOG_CONFIG || {};
const configured = Boolean(config.supabaseUrl && config.supabaseAnonKey && config.ownerEmail);
const supabase = configured ? createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
const $ = (selector) => document.querySelector(selector);
const postList = $("#post-list");
const emptyState = $("#empty-state");
const editor = $("#editor");
const reader = $("#post-reader");
let posts = [];
let session = null;
let toastTimer;

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function formatDate(value) {
  if (!value) return "DRAFT";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function setMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function renderedMarkdown(markdown) {
  return DOMPurify.sanitize(marked.parse(markdown || ""));
}

function renderPosts(filter = "") {
  const needle = filter.trim().toLowerCase();
  const visible = posts.filter((post) => `${post.title} ${post.excerpt || ""}`.toLowerCase().includes(needle));
  postList.innerHTML = visible.map((post) => `
    <a class="post-card" href="?post=${encodeURIComponent(post.slug)}" data-slug="${escapeHtml(post.slug)}">
      <div class="post-meta"><span>${escapeHtml(formatDate(post.published_at))}</span><span class="meta-dot"></span><span>JOURNAL</span></div>
      <h3>${escapeHtml(post.title)}</h3>
      <p>${escapeHtml(post.excerpt || "A new page from the journal.")}</p>
      <span class="card-bottom">Read the story <span aria-hidden="true">→</span></span>
    </a>`).join("");
  emptyState.hidden = visible.length > 0;
  emptyState.textContent = needle ? "No writing matches that search. Try another word." : "No posts yet. The first page is waiting to be written.";
}

async function loadPosts() {
  if (!configured) {
    postList.innerHTML = "";
    emptyState.hidden = false;
    return;
  }
  postList.innerHTML = '<div class="loading-card"><span class="spinner"></span> Opening the journal...</div>';
  const { data, error } = await supabase.from("posts").select("id,title,slug,excerpt,body,status,created_at,published_at,updated_at").order("published_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
  if (error) {
    postList.innerHTML = "";
    emptyState.hidden = false;
    emptyState.textContent = "The journal could not load. Check the Supabase setup and try again.";
    console.error("Could not load posts:", error.message);
    return;
  }
  posts = data || [];
  renderPosts($("#search-input").value);
  const slug = new URLSearchParams(location.search).get("post");
  if (slug) openPost(slug);
}

function openPost(slug) {
  const post = posts.find((item) => item.slug === slug && item.status === "published");
  if (!post) {
    showToast("That post could not be found.");
    return;
  }
  $("#post-content").innerHTML = `
    <header class="reader-header">
      <div class="post-meta"><span>${escapeHtml(formatDate(post.published_at))}</span><span class="meta-dot"></span><span>JOURNAL</span></div>
      <h1>${escapeHtml(post.title)}</h1>
      ${post.excerpt ? `<p class="reader-excerpt">${escapeHtml(post.excerpt)}</p>` : ""}
    </header>
    <div class="markdown-body reader-body">${renderedMarkdown(post.body)}</div>`;
  reader.hidden = false;
  document.body.style.overflow = "hidden";
  history.replaceState(null, "", `?post=${encodeURIComponent(post.slug)}`);
  $("#close-post").focus();
}

function closePost() {
  reader.hidden = true;
  document.body.style.overflow = "";
  history.replaceState(null, "", location.pathname + location.hash);
}

function showEditor() {
  editor.hidden = false;
  editor.scrollIntoView({ behavior: "smooth", block: "start" });
  if (!configured) {
    $("#setup-notice").hidden = false;
    $("#auth-panel").hidden = true;
    $("#writing-desk").hidden = true;
    return;
  }
  $("#setup-notice").hidden = true;
  syncAuth(session);
}

function syncAuth(currentSession) {
  session = currentSession;
  const isOwner = Boolean(session?.user?.email && session.user.email.toLowerCase() === config.ownerEmail.toLowerCase());
  $("#auth-panel").hidden = isOwner;
  $("#writing-desk").hidden = !isOwner;
  if (isOwner) {
    $("#signed-in-label").textContent = `Signed in as ${session.user.email}`;
    loadOwnPosts();
  }
}

async function loadOwnPosts() {
  const { data, error } = await supabase.from("posts").select("id,title,slug,excerpt,body,status,published_at,created_at").order("updated_at", { ascending: false });
  if (error) {
    setMessage($("#save-message"), "Couldn't load your posts. Check your database policies.", true);
    console.error("Could not load owner's posts:", error.message);
    return;
  }
  const select = $("#existing-posts");
  select.innerHTML = '<option value="">Start a new post</option>' + (data || []).map((post) => `<option value="${escapeHtml(post.id)}">${escapeHtml(post.title || "Untitled")} — ${post.status === "published" ? "Published" : "Draft"}</option>`).join("");
  posts = data || [];
  renderPosts($("#search-input").value);
}

function resetEditor() {
  $("#post-form").reset();
  $("#post-id").value = "";
  $("#existing-posts").value = "";
  $("#post-status").value = "published";
  $("#save-post").innerHTML = 'Publish post <span aria-hidden="true">↗</span>';
  $("#post-preview").innerHTML = '<p class="preview-placeholder">Your words will find their shape here.</p>';
  setMessage($("#save-message"), "");
}

function selectPost(id) {
  const post = posts.find((item) => item.id === id);
  if (!post) return resetEditor();
  $("#post-id").value = post.id;
  $("#post-title").value = post.title || "";
  $("#post-excerpt").value = post.excerpt || "";
  $("#post-body").value = post.body || "";
  $("#post-status").value = post.status;
  $("#save-post").innerHTML = post.status === "published" ? 'Update post <span aria-hidden="true">↗</span>' : 'Publish post <span aria-hidden="true">↗</span>';
  updatePreview();
  setMessage($("#save-message"), "");
}

function updatePreview() {
  const body = $("#post-body").value;
  $("#post-preview").innerHTML = body ? renderedMarkdown(body) : '<p class="preview-placeholder">Your words will find their shape here.</p>';
}

function slugify(text) {
  return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "untitled";
}

async function uniqueSlug(title, currentId) {
  const base = slugify(title);
  let candidate = base;
  let suffix = 2;
  while (true) {
    const { data, error } = await supabase.from("posts").select("id").eq("slug", candidate).maybeSingle();
    if (error) throw error;
    if (!data || data.id === currentId) return candidate;
    candidate = `${base}-${suffix++}`;
  }
}

$("#write-link").addEventListener("click", showEditor);
$("#back-to-journal").addEventListener("click", () => $("#journal").scrollIntoView({ behavior: "smooth" }));
$("#close-post").addEventListener("click", closePost);
$("#search-input").addEventListener("input", (event) => renderPosts(event.target.value));
postList.addEventListener("click", (event) => {
  const card = event.target.closest(".post-card");
  if (!card) return;
  event.preventDefault();
  openPost(card.dataset.slug);
});
$("#post-title").addEventListener("input", () => {
  $("#post-preview").innerHTML = $("#post-body").value ? renderedMarkdown($("#post-body").value) : '<p class="preview-placeholder">Your words will find their shape here.</p>';
});
$("#post-body").addEventListener("input", updatePreview);
$("#existing-posts").addEventListener("change", (event) => selectPost(event.target.value));
$("#new-post").addEventListener("click", resetEditor);
$("#sign-out").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    showToast("Couldn't sign out. Please try again.");
    console.error("Sign out failed:", error.message);
    return;
  }
  syncAuth(null);
  showToast("You are signed out.");
});

$("#auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = $("#owner-email").value.trim();
  if (email.toLowerCase() !== config.ownerEmail.toLowerCase()) {
    setMessage($("#auth-message"), "Use the blog owner email configured for this site.", true);
    return;
  }
  const button = event.currentTarget.querySelector("button[type=submit]");
  button.disabled = true;
  setMessage($("#auth-message"), "Sending your secure sign-in link...");
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}${location.pathname}` } });
  button.disabled = false;
  if (error) {
    setMessage($("#auth-message"), "Couldn't send the sign-in link. Check your Supabase Auth settings.", true);
    console.error("Sign-in link failed:", error.message);
    return;
  }
  setMessage($("#auth-message"), "Check your inbox for the sign-in link.");
});

$("#post-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!session?.user?.email || session.user.email.toLowerCase() !== config.ownerEmail.toLowerCase()) {
    setMessage($("#save-message"), "Sign in with the blog owner email before publishing.", true);
    return;
  }
  const button = $("#save-post");
  button.disabled = true;
  setMessage($("#save-message"), "Saving your words...");
  const currentId = $("#post-id").value || null;
  try {
    const status = $("#post-status").value;
    const slug = await uniqueSlug($("#post-title").value.trim(), currentId);
    const now = new Date().toISOString();
    const payload = {
      ...(currentId ? { id: currentId } : {}),
      title: $("#post-title").value.trim(),
      slug,
      excerpt: $("#post-excerpt").value.trim(),
      body: $("#post-body").value,
      status,
      updated_at: now,
      published_at: status === "published" ? (posts.find((post) => post.id === currentId)?.published_at || now) : null
    };
    const { error } = await supabase.from("posts").upsert(payload).select().single();
    if (error) throw error;
    setMessage($("#save-message"), status === "published" ? "Published. Your post is live on the journal." : "Draft saved. Only you can see it.");
    await loadOwnPosts();
    if (!currentId) {
      const created = posts.find((post) => post.slug === slug);
      if (created) {
        $("#post-id").value = created.id;
        $("#existing-posts").value = created.id;
      }
    }
    $("#save-post").innerHTML = status === "published" ? 'Update post <span aria-hidden="true">↗</span>' : 'Save draft <span aria-hidden="true">↗</span>';
    if (status === "published") showToast("Your post is published.");
  } catch (error) {
    setMessage($("#save-message"), "Couldn't save this post. Check the database setup and try again.", true);
    console.error("Post save failed:", error.message);
  } finally {
    button.disabled = false;
  }
});

if (configured) {
  const { data: { session: initialSession } } = await supabase.auth.getSession();
  syncAuth(initialSession);
  supabase.auth.onAuthStateChange((_event, nextSession) => syncAuth(nextSession));
  await loadPosts();
} else {
  postList.innerHTML = "";
  emptyState.hidden = false;
  emptyState.textContent = "The journal is ready for its first post. Set up the connected editor to begin.";
}

if (location.hash === "#write") showEditor();
