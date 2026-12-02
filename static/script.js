
// ==========================================
// VEXUS AI 2.0
// COMPLETE FRONTEND JAVASCRIPT
// ==========================================

const form = document.getElementById("chatForm");
const input = document.getElementById("userInput");
const messagesBox = document.getElementById("messages");
const welcome = document.getElementById("welcome");
const sendBtn = document.getElementById("sendBtn");

let conversation = [];
let currentSector = "general";
let isSending = false;

const sectorNames = {
    general: "Vexus AI Assistant",
    education: "Education AI",
    coding: "Coding AI",
    business: "Business AI",
    creative: "Creative AI",
    travel: "Travel AI",
    health: "Health AI"
};


// ==========================================
// SAFE ELEMENT CREATION
// ==========================================

function createElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}


// ==========================================
// CHAT DISPLAY
// ==========================================

function addMessage(role, content, images = []) {

    const wrapper = createElement(
        "div",
        `message ${role}`
    );

    if (role === "user") {

        const text = createElement(
            "div",
            "message-content",
            content
        );

        wrapper.appendChild(text);

    } else {

        const avatar = createElement(
            "div",
            "ai-avatar",
            "V"
        );

        const contentBox = createElement(
            "div",
            "message-content"
        );

        const text = createElement(
            "div",
            "ai-content",
            content
        );

        contentBox.appendChild(text);

        if (images.length > 0) {

            const heading = createElement(
                "h4",
                "",
                "Related images"
            );

            heading.style.margin = "20px 0 12px";

            contentBox.appendChild(heading);

            const gallery = createElement("div");

            gallery.style.display = "grid";
            gallery.style.gridTemplateColumns =
                "repeat(auto-fit, minmax(130px, 1fr))";
            gallery.style.gap = "12px";

            images.forEach(item => {

                if (!item.url) return;

                const card = createElement("div");

                const img = createElement("img");

                img.src = item.url;
                img.alt = item.title || "Related image";
                img.loading = "lazy";

                img.style.width = "100%";
                img.style.borderRadius = "10px";
                img.style.aspectRatio = "4 / 3";
                img.style.objectFit = "cover";

                const title = createElement(
                    "p",
                    "",
                    item.title || "Educational image"
                );

                title.style.fontSize = "11px";
                title.style.marginTop = "6px";

                card.append(img, title);

                const creditText = [
                    item.artist || "Creator not listed",
                    item.license || "License not specified"
                ].join(" | ");

                const credit = createElement(
                    "small",
                    "",
                    creditText
                );

                credit.style.display = "block";
                credit.style.fontSize = "10px";
                credit.style.color = "#929bb0";
                credit.style.marginTop = "5px";

                card.appendChild(credit);

                if (item.source) {

                    const source = createElement(
                        "a",
                        "",
                        "View source ↗"
                    );

                    source.href = item.source;
                    source.target = "_blank";
                    source.rel = "noopener noreferrer";

                    source.style.fontSize = "11px";
                    source.style.display = "inline-block";
                    source.style.marginTop = "6px";
                    source.style.color = "#91a2ff";

                    card.appendChild(source);
                }

                if (item.license_url) {

                    const licenseLink = createElement(
                        "a",
                        "",
                        "License details"
                    );

                    licenseLink.href = item.license_url;
                    licenseLink.target = "_blank";
                    licenseLink.rel = "noopener noreferrer";

                    licenseLink.style.fontSize = "11px";
                    licenseLink.style.display = "block";
                    licenseLink.style.marginTop = "5px";
                    licenseLink.style.color = "#91a2ff";

                    card.appendChild(licenseLink);
                }

                img.addEventListener("error", () => {
                    card.remove();
                });

                gallery.appendChild(card);
            });

            contentBox.appendChild(gallery);
        }

        wrapper.append(avatar, contentBox);
    }

    messagesBox.appendChild(wrapper);

    scrollToBottom();
}


// ==========================================
// SCROLL
// ==========================================

function scrollToBottom() {

    const area = document.getElementById("chatArea");

    area.scrollTop = area.scrollHeight;
}


// ==========================================
// LOADING
// ==========================================

function showLoading() {

    const loading = createElement(
        "div",
        "message"
    );

    loading.id = "loading";

    const avatar = createElement(
        "div",
        "ai-avatar",
        "V"
    );

    const text = createElement(
        "div",
        "message-content ai-content",
        "Vexus AI is thinking..."
    );

    loading.append(avatar, text);

    messagesBox.appendChild(loading);

    scrollToBottom();
}


// ==========================================
// SEND MESSAGE
// ==========================================

async function sendMessage(message) {

    if (!message.trim() || isSending) return;

    isSending = true;

    sendBtn.disabled = true;
    input.disabled = true;

    welcome.style.display = "none";

    addMessage("user", message);

    conversation.push({
        role: "user",
        content: message
    });

    showLoading();

    try {

        const response = await fetch("/api/chat", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                messages: conversation,
                sector: currentSector
            })
        });

        const data = await response.json();

        document.getElementById("loading")?.remove();

        if (!response.ok) {

            throw new Error(
                data.error || "AI request failed."
            );
        }

        if (!data.reply) {

            throw new Error("Empty AI response.");
        }

        conversation.push({
            role: "assistant",
            content: data.reply
        });

        addMessage(
            "assistant",
            data.reply,
            Array.isArray(data.images) ? data.images : []
        );

    } catch (error) {

        document.getElementById("loading")?.remove();

        console.error(error);

        conversation.pop();

        addMessage(
            "assistant",
            "Sorry, something went wrong: " + error.message
        );

    } finally {

        isSending = false;

        sendBtn.disabled = false;
        input.disabled = false;

        input.focus();
    }
}


// ==========================================
// CHAT FORM
// ==========================================

form.addEventListener("submit", event => {

    event.preventDefault();

    const message = input.value.trim();

    if (!message || isSending) return;

    input.value = "";
    input.style.height = "auto";

    sendMessage(message);
});


input.addEventListener("keydown", event => {

    if (event.key === "Enter" && !event.shiftKey) {

        event.preventDefault();

        form.requestSubmit();
    }
});


input.addEventListener("input", () => {

    input.style.height = "auto";

    input.style.height =
        Math.min(input.scrollHeight, 140) + "px";
});


// ==========================================
// NEW CHAT
// ==========================================

document.getElementById("newChat").addEventListener(
    "click",
    () => {

        if (isSending) return;

        conversation = [];

        messagesBox.innerHTML = "";

        welcome.style.display = "block";

        input.value = "";
        input.focus();
    }
);


// ==========================================
// SECTOR SWITCHING
// ==========================================

document.querySelectorAll(".sector").forEach(button => {

    button.addEventListener("click", () => {

        if (isSending) return;

        document.querySelectorAll(".sector").forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        currentSector = button.dataset.sector;

        document.getElementById("topTitle").textContent =
            sectorNames[currentSector];

        conversation = [];

        messagesBox.innerHTML = "";

        welcome.style.display = "block";

        showView("chat");

        document.getElementById("sidebar").classList.remove("open");
    });
});


// ==========================================
// SUGGESTIONS
// ==========================================

document.querySelectorAll(".suggestion").forEach(button => {

    button.addEventListener("click", () => {

        if (isSending) return;

        const prompt = button.dataset.prompt;

        if (prompt) {
            sendMessage(prompt);
        }
    });
});


// ==========================================
// VIEW NAVIGATION
// ==========================================

function showView(view) {

    document.querySelectorAll(".view").forEach(item => {
        item.classList.remove("active");
    });

    const target = document.getElementById(
        view === "images" ? "imagesView" : "chatView"
    );

    target.classList.add("active");

    document.querySelectorAll(".nav-item").forEach(item => {

        item.classList.toggle(
            "active",
            item.dataset.view === view
        );
    });

    document.getElementById("topTitle").textContent =
        view === "images"
            ? "Vexus Image Studio"
            : sectorNames[currentSector];
}


document.querySelectorAll(".nav-item").forEach(button => {

    button.addEventListener("click", () => {

        showView(button.dataset.view);

        document.getElementById("sidebar").classList.remove("open");
    });
});


// ==========================================
// IMAGE STUDIO
// ==========================================

const imagePrompt = document.getElementById("imagePrompt");
const imageAction = document.getElementById("imageAction");
const imageActionText = document.getElementById("imageActionText");
const imageStatus = document.getElementById("imageStatus");
const imageGallery = document.getElementById("imageGallery");

let imageMode = "generate";
let imageBusy = false;


// ==========================================
// IMAGE TABS
// ==========================================

document.querySelectorAll(".image-tab").forEach(button => {

    button.addEventListener("click", () => {

        if (imageBusy) return;

        document.querySelectorAll(".image-tab").forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        imageMode = button.dataset.mode;

        if (imageMode === "generate") {

            document.getElementById("imageLabel").textContent =
                "Describe the image you want to create";

            imagePrompt.placeholder =
                "A futuristic city at night, cinematic lighting...";

            document.getElementById("imageHint").textContent =
                "Create original AI artwork";

            imageActionText.textContent =
                "Generate Image ↗";

            document.getElementById("galleryTitle").textContent =
                "Your creations";

            document.getElementById("imageCredit").textContent =
                "Generated images are created through OpenAI.";

        } else {

            document.getElementById("imageLabel").textContent =
                "What images are you looking for?";

            imagePrompt.placeholder =
                "Search mountains, robots, technology...";

            document.getElementById("imageHint").textContent =
                "Search Wikimedia Commons images";

            imageActionText.textContent =
                "Search Images ↗";

            document.getElementById("galleryTitle").textContent =
                "Search results";

            document.getElementById("imageCredit").textContent =
                "Review each image's license before reuse.";
        }

        imageStatus.textContent = "";
    });
});


// ==========================================
// IMAGE CARD
// ==========================================

function createImageCard(image, title, source, extra = "") {

    const card = createElement("div", "image-card");

    const img = createElement("img");

    img.src = image;
    img.alt = title;
    img.loading = "lazy";

    const info = createElement("div", "image-info");

    const name = createElement("p", "", title);

    info.appendChild(name);

    if (extra) {

        const details = createElement("p", "", extra);

        details.style.marginTop = "6px";

        info.appendChild(details);
    }

    if (source) {

        const link = createElement(
            "a",
            "",
            "View source ↗"
        );

        link.href = source;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        info.appendChild(link);
    }

    img.addEventListener("error", () => {
        card.remove();
    });

    card.append(img, info);

    imageGallery.appendChild(card);
}


// ==========================================
// GENERATE IMAGE
// ==========================================

async function generateImage(prompt) {

    imageStatus.textContent =
        "Creating your image. Please wait...";

    const response = await fetch("/api/generate-image", {

        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            prompt: prompt
        })
    });

    const data = await response.json();

    if (!response.ok) {

        throw new Error(
            data.error || "Image generation failed."
        );
    }

    if (!data.image) {

        throw new Error("No image returned.");
    }

    if (imageGallery.querySelector(".empty-gallery")) {
        imageGallery.innerHTML = "";
    }

    createImageCard(
        data.image,
        prompt,
        data.image
    );

    imageStatus.textContent =
        "✓ Image generated successfully!";
}


// ==========================================
// SEARCH IMAGES
// ==========================================

async function searchImages(query) {

    imageStatus.textContent = "Searching images...";

    const response = await fetch("/api/search-images", {

        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            query: query
        })
    });

    const data = await response.json();

    if (!response.ok) {

        throw new Error(
            data.error || "Image search failed."
        );
    }

    imageGallery.innerHTML = "";

    if (!data.images || data.images.length === 0) {

        const empty = createElement("div", "empty-gallery");

        empty.style.gridColumn = "1 / -1";

        empty.append(
            createElement("div", "", "◉"),
            createElement("p", "", "No images found."),
            createElement("small", "", "Try another search term.")
        );

        imageGallery.appendChild(empty);

        imageStatus.textContent = "No images found.";

        return;
    }

    data.images.forEach(item => {

        const credit = [
            item.artist ? "Creator: " + item.artist : "",
            item.license ? "License: " + item.license : ""
        ].filter(Boolean).join(" | ");

        createImageCard(
            item.url,
            item.title,
            item.source,
            credit
        );
    });

    imageStatus.textContent =
        `${data.images.length} images found.`;
}


// ==========================================
// IMAGE ACTION
// ==========================================

imageAction.addEventListener("click", async () => {

    const prompt = imagePrompt.value.trim();

    if (!prompt) {

        imageStatus.textContent =
            "Please enter a description.";

        return;
    }

    if (imageBusy) return;

    imageBusy = true;
    imageAction.disabled = true;

    try {

        if (imageMode === "generate") {

            if (imageGallery.querySelector(".empty-gallery")) {
                imageGallery.innerHTML = "";
            }

            await generateImage(prompt);

        } else {

            await searchImages(prompt);
        }

    } catch (error) {

        console.error(error);

        imageStatus.textContent =
            "Error: " + error.message;

    } finally {

        imageBusy = false;
        imageAction.disabled = false;
    }
});


// ==========================================
// MOBILE SIDEBAR
// ==========================================

document.getElementById("menuBtn").addEventListener(
    "click",
    () => {

        document.getElementById("sidebar").classList.toggle("open");
    }
);


console.log("Vexus AI 2.0 successfully loaded!");
