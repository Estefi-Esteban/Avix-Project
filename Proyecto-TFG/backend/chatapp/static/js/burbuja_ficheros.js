
document.getElementById("attachButton").addEventListener("click", function () {
    document.getElementById("filemenu").click();
});

window.selectedFiles = [];

document.getElementById("filemenu").addEventListener("change", function (event) {
    let fileListContainer = document.getElementById("file-list");
    if (!fileListContainer) {
        createFileListContainer();
        fileListContainer = document.getElementById("file-list");
    }

    // Convertir FileList en un array y filtrar archivos duplicados
    const files = Array.from(event.target.files);
    files.forEach(file => {
        if (!window.selectedFiles.some(f => f.name === file.name && f.size === file.size)) {
            window.selectedFiles.push(file);
            createFileBubble(file);
        }
    });

    console.log("Archivos almacenados:", window.selectedFiles);
});


function createFileListContainer() {
    const chatInput = document.querySelector(".chat-input");
    const fileListContainer = document.createElement("div");
    fileListContainer.id = "file-list";
    fileListContainer.style.display = "flex";
    fileListContainer.style.flexWrap = "wrap";
    fileListContainer.style.gap = "10px";
    fileListContainer.style.marginBottom = "10px";
    chatInput.prepend(fileListContainer);
}

function createFileBubble(file) {
    const fileListContainer = document.getElementById("file-list");

    const fileBubble = document.createElement("div");
    fileBubble.classList.add("file-bubble");
    fileBubble.style.display = "flex";
    fileBubble.style.alignItems = "center";
    fileBubble.style.gap = "8px";
    fileBubble.style.backgroundColor = "#f3f3f3";
    fileBubble.style.padding = "8px 12px";
    fileBubble.style.borderRadius = "20px";
    fileBubble.style.fontSize = "14px";
    fileBubble.style.boxShadow = "2px 2px 5px rgba(0, 0, 0, 0.1)";

    // Asegúrate de que `file.type` está definido
    const fileType = file.type || "application/octet-stream";  // Valor predeterminado si el tipo no está disponible

    const fileIcon = document.createElement("img");
    fileIcon.src = getFileIcon(fileType);  // Usa el fileType seguro
    fileIcon.style.width = "20px";
    fileIcon.style.height = "20px";

    const fileName = document.createElement("span");
    fileName.textContent = file.name;

    const removeBtn = document.createElement("button");
    removeBtn.textContent = "✖";
    removeBtn.style.background = "none";
    removeBtn.style.border = "none";
    removeBtn.style.cursor = "pointer";
    removeBtn.style.color = "red";
    removeBtn.onclick = () => fileBubble.remove();

    fileBubble.appendChild(fileIcon);
    fileBubble.appendChild(fileName);
    fileBubble.appendChild(removeBtn);

    fileListContainer.appendChild(fileBubble);
}


function getFileIcon(type) {
    if (type.includes("pdf")) return "https://cdn-icons-png.flaticon.com/512/337/337946.png";
    if (type.includes("image")) return "https://cdn-icons-png.flaticon.com/512/337/337948.png";
    if (type.includes("javascript")) return "https://cdn-icons-png.flaticon.com/512/337/337941.png";
    if (type.includes("python")) return "https://cdn-icons-png.flaticon.com/512/337/337940.png";
    return "https://cdn-icons-png.flaticon.com/512/337/337932.png";
}
