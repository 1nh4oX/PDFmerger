/**
 * PDF 智能合并器 - 主应用逻辑
 * 更新版本：高级纯黑主题、页面预览、视图模式切换
 */

// ===== 全局状态 =====
const state = {
    materials: [],      // 材料区的 PDF 文件列表
    outputPages: [],    // 成品区的页面列表
    draggedPage: null,  // 当前拖拽的页面
    insertIndex: -1,    // 插入位置索引
    viewMode: 'grid',   // 视图模式: 'grid' 或 'scroll'
};

// ===== DOM 元素 =====
const elements = {
    dropZone: document.getElementById('dropZone'),
    fileInput: document.getElementById('fileInput'),
    materialsArea: document.getElementById('materialsArea'),
    materialsList: document.getElementById('materialsList'),
    outputPages: document.getElementById('outputPages'),
    emptyState: document.getElementById('emptyState'),
    pageCount: document.getElementById('pageCount'),
    exportBtn: document.getElementById('exportBtn'),
    clearAllBtn: document.getElementById('clearAllBtn'),
    deleteZone: document.getElementById('deleteZone'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    loadingText: document.getElementById('loadingText'),
    progressFill: document.getElementById('progressFill'),
    toast: document.getElementById('toast'),
    pageModal: document.getElementById('pageModal'),
    modalImage: document.getElementById('modalImage'),
    modalInfo: document.getElementById('modalInfo'),
    modalClose: document.getElementById('modalClose'),
    modeBtns: document.querySelectorAll('.mode-btn'),
};

// ===== 初始化 =====
function init() {
    setupEventListeners();
    setupHeartbeat();
}

function setupEventListeners() {
    // 文件拖放
    elements.dropZone.addEventListener('dragover', handleDragOver);
    elements.dropZone.addEventListener('dragleave', handleDragLeave);
    elements.dropZone.addEventListener('drop', handleDrop);

    // 文件选择
    elements.fileInput.addEventListener('change', handleFileSelect);

    // 按钮
    elements.exportBtn.addEventListener('click', exportPDF);
    elements.clearAllBtn.addEventListener('click', clearAll);

    // 删除区域
    elements.deleteZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        elements.deleteZone.classList.add('drag-over');
    });
    elements.deleteZone.addEventListener('dragleave', () => {
        elements.deleteZone.classList.remove('drag-over');
    });
    elements.deleteZone.addEventListener('drop', handleDeleteDrop);

    // 成品区拖放
    elements.outputPages.addEventListener('dragover', handleOutputDragOver);
    elements.outputPages.addEventListener('dragleave', handleOutputDragLeave);
    elements.outputPages.addEventListener('drop', handleOutputDrop);

    // 模态框
    elements.modalClose.addEventListener('click', closeModal);
    elements.pageModal.addEventListener('click', (e) => {
        if (e.target === elements.pageModal) {
            closeModal();
        }
    });

    // ESC关闭模态框
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && elements.pageModal.classList.contains('active')) {
            closeModal();
        }
    });

    // 视图模式切换
    elements.modeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const mode = btn.dataset.mode;
            if (mode !== state.viewMode) {
                state.viewMode = mode;
                elements.modeBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                updateViewMode();
            }
        });
    });
}

// ===== HTTP 心跳 (用于自动关闭服务器) =====
function setupHeartbeat() {
    // 每2秒发送心跳
    setInterval(() => {
        fetch('/heartbeat').catch(() => { });
    }, 2000);

    // 页面卸载时发送最后一次心跳
    window.addEventListener('beforeunload', () => {
        // 使用 navigator.sendBeacon 确保请求发送
        navigator.sendBeacon('/heartbeat');
    });
}

// ===== 视图模式 =====
function updateViewMode() {
    if (state.viewMode === 'scroll') {
        elements.outputPages.classList.add('scroll-mode');
    } else {
        elements.outputPages.classList.remove('scroll-mode');
    }
}

// ===== 模态框 =====
function openModal(imageData, info) {
    elements.modalImage.src = imageData;
    elements.modalInfo.textContent = info;
    elements.pageModal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    elements.pageModal.classList.remove('active');
    document.body.style.overflow = '';
}

// ===== 文件拖放处理 =====
function handleDragOver(e) {
    e.preventDefault();
    elements.dropZone.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    elements.dropZone.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    elements.dropZone.classList.remove('drag-over');

    // 同时检查 MIME 类型和文件扩展名
    const files = Array.from(e.dataTransfer.files).filter(f =>
        f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (files.length > 0) {
        loadPDFFiles(files);
    } else {
        showToast('请拖放 PDF 文件', 'error');
    }
}

function handleFileSelect(e) {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
        loadPDFFiles(files);
    }
    e.target.value = '';
}

// ===== 更新材料区状态 =====
function updateMaterialsAreaState() {
    if (state.materials.length > 0) {
        elements.materialsArea.classList.add('has-materials');
    } else {
        elements.materialsArea.classList.remove('has-materials');
    }
}

// ===== 重复文件检测 =====
function checkDuplicateName(fileName) {
    const baseName = fileName.replace(/\.pdf$/i, '');
    const existingNames = state.materials.map(m => m.name);

    let count = 0;
    let finalName = fileName;

    for (const name of existingNames) {
        const existingBase = name.replace(/\.pdf$/i, '').replace(/\(\d+\)$/, '').trim();
        if (existingBase === baseName || name === fileName) {
            count++;
        }
    }

    if (count > 0) {
        finalName = `${baseName}(${count}).pdf`;
        showToast(`检测到重复文件，已重命名为 ${finalName}`, 'warning');
    }

    return finalName;
}

// ===== 加载 PDF 文件 =====
async function loadPDFFiles(files) {
    showLoading('正在加载 PDF...');

    for (let i = 0; i < files.length; i++) {
        try {
            updateProgress((i / files.length) * 100);
            await loadSinglePDF(files[i]);
        } catch (error) {
            console.error('加载失败:', error);
            showToast(`加载 ${files[i].name} 失败: ${error.message}`, 'error');
        }
    }

    hideLoading();
    renderMaterials();
    updateMaterialsAreaState();
}

async function loadSinglePDF(file) {
    // 读取文件为 ArrayBuffer
    const arrayBuffer = await file.arrayBuffer();

    // 先复制，避免 detached 问题
    const dataForMerge = arrayBuffer.slice(0);
    const dataForPreview = new Uint8Array(arrayBuffer.slice(0));

    // 检测重复文件名
    const displayName = checkDuplicateName(file.name);

    // 使用 pdf.js 加载
    const loadingTask = pdfjsLib.getDocument({ data: dataForPreview });
    const pdfDoc = await loadingTask.promise;

    const material = {
        id: generateId(),
        name: displayName,
        originalName: file.name,
        data: dataForMerge,
        pageCount: pdfDoc.numPages,
        pages: [],
    };

    // 渲染每一页的缩略图（高分辨率）
    for (let i = 1; i <= pdfDoc.numPages; i++) {
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale: 1 });
        const isLandscape = viewport.width > viewport.height;

        const imageData = await renderPageToImageData(page, 1200);  // 提高分辨率到1200px
        material.pages.push({
            pageNum: i,
            imageData: imageData,
            isLandscape: isLandscape,
        });
    }

    state.materials.push(material);
}

// 渲染页面为 base64 图片数据
async function renderPageToImageData(page, width) {
    const viewport = page.getViewport({ scale: 1 });
    const scale = width / viewport.width;
    const scaledViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = scaledViewport.width;
    canvas.height = scaledViewport.height;

    const context = canvas.getContext('2d');

    // 填充白色背景
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
        canvasContext: context,
        viewport: scaledViewport,
    }).promise;

    // 转为 base64 图片
    return canvas.toDataURL('image/png');
}

// ===== 渲染材料区 =====
function renderMaterials() {
    elements.materialsList.innerHTML = '';

    state.materials.forEach(material => {
        const card = createMaterialCard(material);
        elements.materialsList.appendChild(card);
    });
}

function createMaterialCard(material) {
    const card = document.createElement('div');
    card.className = 'material-card';
    card.dataset.materialId = material.id;

    card.innerHTML = `
        <div class="material-header">
            <div class="material-info">
                <span class="material-icon">PDF</span>
                <span class="material-name" title="${material.name}">${material.name}</span>
                <span class="material-pages">(${material.pageCount} 页)</span>
            </div>
            <div class="material-actions">
                <button class="btn btn-small btn-outline add-all-btn">全部添加</button>
                <button class="btn btn-small btn-secondary remove-btn">移除</button>
            </div>
        </div>
        <div class="material-thumbnails"></div>
    `;

    const thumbnailsContainer = card.querySelector('.material-thumbnails');
    material.pages.forEach((page, index) => {
        const thumbnail = createThumbnail(material, page, index);
        thumbnailsContainer.appendChild(thumbnail);
    });

    card.querySelector('.add-all-btn').addEventListener('click', () => {
        addAllPagesToOutput(material);
    });

    card.querySelector('.remove-btn').addEventListener('click', () => {
        removeMaterial(material.id);
    });

    return card;
}

function createThumbnail(material, page, index) {
    const thumbnail = document.createElement('div');
    thumbnail.className = `thumbnail ${page.isLandscape ? 'landscape' : ''}`;
    thumbnail.dataset.materialId = material.id;
    thumbnail.dataset.pageNum = page.pageNum;
    thumbnail.draggable = true;

    // 使用 img 标签显示缩略图
    const img = document.createElement('img');
    img.src = page.imageData;
    img.alt = `第 ${page.pageNum} 页`;
    thumbnail.appendChild(img);

    const number = document.createElement('span');
    number.className = 'thumbnail-number';
    number.textContent = page.pageNum;
    thumbnail.appendChild(number);

    const check = document.createElement('span');
    check.className = 'thumbnail-check';
    check.textContent = '✓';
    thumbnail.appendChild(check);

    // 单击预览
    let clickTimer = null;
    thumbnail.addEventListener('click', (e) => {
        if (clickTimer) {
            clearTimeout(clickTimer);
            clickTimer = null;
            return; // 双击时不触发单击
        }
        clickTimer = setTimeout(() => {
            clickTimer = null;
            openModal(page.imageData, `${material.name} - 第 ${page.pageNum} 页`);
        }, 200);
    });

    // 双击添加
    thumbnail.addEventListener('dblclick', () => {
        if (clickTimer) {
            clearTimeout(clickTimer);
            clickTimer = null;
        }
        addPageToOutput(material, page);
    });

    // 拖拽
    thumbnail.addEventListener('dragstart', (e) => {
        state.draggedPage = {
            type: 'material-page',
            materialId: material.id,
            pageNum: page.pageNum,
        };
        e.dataTransfer.effectAllowed = 'copy';
        thumbnail.classList.add('dragging');
    });

    thumbnail.addEventListener('dragend', () => {
        thumbnail.classList.remove('dragging');
        state.draggedPage = null;
    });

    return thumbnail;
}

// ===== 成品区操作 =====
function addPageToOutput(material, page, insertAt = -1) {
    const outputPage = {
        id: generateId(),
        materialId: material.id,
        materialName: material.name,
        pageNum: page.pageNum,
        materialName: material.name,
        pageNum: page.pageNum,
        imageData: page.imageData,
        isLandscape: page.isLandscape,
    };

    if (insertAt >= 0 && insertAt < state.outputPages.length) {
        state.outputPages.splice(insertAt, 0, outputPage);
    } else {
        state.outputPages.push(outputPage);
    }

    renderOutput();
    showToast(`已添加 ${material.name} 第 ${page.pageNum} 页`);
}

function addAllPagesToOutput(material) {
    material.pages.forEach(page => {
        const outputPage = {
            id: generateId(),
            materialId: material.id,
            materialName: material.name,
            pageNum: page.pageNum,
        materialName: material.name,
        pageNum: page.pageNum,
        imageData: page.imageData,
        isLandscape: page.isLandscape,
    };
        state.outputPages.push(outputPage);
    });

    renderOutput();
    showToast(`已添加 ${material.name} 共 ${material.pageCount} 页`);
}

function removeMaterial(materialId) {
    state.materials = state.materials.filter(m => m.id !== materialId);
    state.outputPages = state.outputPages.filter(p => p.materialId !== materialId);
    renderMaterials();
    renderOutput();
    updateMaterialsAreaState();
}

function removeOutputPage(pageId) {
    state.outputPages = state.outputPages.filter(p => p.id !== pageId);
    renderOutput();
}

function renderOutput() {
    elements.outputPages.innerHTML = '';

    if (state.outputPages.length === 0) {
        elements.outputPages.appendChild(createEmptyState());
        elements.exportBtn.disabled = true;
    } else {
        elements.exportBtn.disabled = false;
        state.outputPages.forEach((page, index) => {
            const pageEl = createOutputPage(page, index);
            elements.outputPages.appendChild(pageEl);
        });
    }

    elements.pageCount.textContent = state.outputPages.length;
    updateViewMode();
}

function createEmptyState() {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `
        <div class="empty-icon">
            <div class="box"></div>
            <div class="lid"></div>
        </div>
        <p>暂无页面</p>
        <p class="empty-hint">双击左侧页面添加，或拖拽到此处</p>
    `;
    return empty;
}

function createOutputPage(page, index) {
    const wrapper = document.createElement('div');
    wrapper.className = 'output-page-wrapper';
    wrapper.dataset.index = index;

    // 插入指示器（在页面前面）
    const insertIndicator = document.createElement('div');
    insertIndicator.className = 'insert-indicator';
    wrapper.appendChild(insertIndicator);

    const pageEl = document.createElement('div');
    pageEl.className = `output-page ${page.isLandscape ? 'landscape' : ''}`;
    pageEl.dataset.pageId = page.id;
    pageEl.dataset.index = index;
    pageEl.draggable = true;

    // 使用 img 显示缩略图
    const img = document.createElement('img');
    img.src = page.imageData;
    img.alt = `${page.materialName} 第 ${page.pageNum} 页`;
    pageEl.appendChild(img);

    // 页码
    const number = document.createElement('span');
    number.className = 'output-page-number';
    number.textContent = index + 1;
    pageEl.appendChild(number);

    // 来源
    const source = document.createElement('span');
    source.className = 'output-page-source';
    const shortName = page.materialName.length > 12
        ? page.materialName.slice(0, 10) + '...'
        : page.materialName;
    source.textContent = `${shortName}:${page.pageNum}`;
    source.title = `${page.materialName} 第 ${page.pageNum} 页`;
    pageEl.appendChild(source);

    // 删除按钮
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'output-page-delete';
    deleteBtn.textContent = '×';
    deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeOutputPage(page.id);
    });
    pageEl.appendChild(deleteBtn);

    // 点击预览
    let clickTimer = null;
    pageEl.addEventListener('click', (e) => {
        if (e.target === deleteBtn) return;
        if (clickTimer) {
            clearTimeout(clickTimer);
            clickTimer = null;
            return;
        }
        clickTimer = setTimeout(() => {
            clickTimer = null;
            openModal(page.imageData, `第 ${index + 1} 页 (来源: ${page.materialName}:${page.pageNum})`);
        }, 200);
    });

    // 成品区页面拖拽
    pageEl.addEventListener('dragstart', (e) => {
        state.draggedPage = {
            type: 'output-page',
            pageId: page.id,
            fromIndex: index,
        };
        pageEl.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
    });

    pageEl.addEventListener('dragend', () => {
        pageEl.classList.remove('dragging');
        clearInsertIndicators();
        state.draggedPage = null;
        state.insertIndex = -1;
    });

    wrapper.appendChild(pageEl);
    return wrapper;
}

// ===== 成品区拖放排序 =====
function handleOutputDragOver(e) {
    e.preventDefault();

    if (!state.draggedPage) return;

    const wrappers = Array.from(elements.outputPages.querySelectorAll('.output-page-wrapper'));

    // 清除之前的指示器
    clearInsertIndicators();

    // 如果没有页面，插入到首位
    if (wrappers.length === 0) {
        state.insertIndex = 0;
        elements.outputPages.classList.add('show-insert-first');
        return;
    }

    // 找到最近的插入位置（考虑X和Y坐标）
    let insertIndex = -1;
    let minDistance = Infinity;

    for (let i = 0; i < wrappers.length; i++) {
        const rect = wrappers[i].getBoundingClientRect();

        // 检查鼠标是否在这个元素的同一行（Y轴范围内）
        const inSameRow = e.clientY >= rect.top - 10 && e.clientY <= rect.bottom + 10;

        if (inSameRow) {
            // 检查是否在元素左侧
            if (e.clientX < rect.left + rect.width / 2) {
                const distance = Math.abs(e.clientX - rect.left);
                if (distance < minDistance) {
                    minDistance = distance;
                    insertIndex = i;
                }
            }
        }
    }

    // 如果没找到合适位置，检查是否在最后一个元素的右侧或下方
    if (insertIndex === -1) {
        // 找到鼠标所在行的最后一个元素
        let lastInRow = -1;
        for (let i = 0; i < wrappers.length; i++) {
            const rect = wrappers[i].getBoundingClientRect();
            const inSameRow = e.clientY >= rect.top - 10 && e.clientY <= rect.bottom + 10;
            if (inSameRow) {
                lastInRow = i;
            }
        }

        if (lastInRow >= 0) {
            // 在这一行的最后一个元素之后插入
            insertIndex = lastInRow + 1;
        } else {
            // 默认插入到最后
            insertIndex = wrappers.length;
        }
    }

    // 如果是从成品区拖拽，调整索引
    if (state.draggedPage.type === 'output-page') {
        const fromIndex = state.draggedPage.fromIndex;
        // 如果是同一个位置，不显示指示器
        if (insertIndex === fromIndex || insertIndex === fromIndex + 1) {
            state.insertIndex = -1;
            return;
        }
    }

    state.insertIndex = insertIndex;

    // 显示插入指示器
    if (insertIndex === 0) {
        // 首位插入
        elements.outputPages.classList.add('show-insert-first');
    } else if (insertIndex < wrappers.length) {
        wrappers[insertIndex].classList.add('show-insert-before');
    } else if (wrappers.length > 0) {
        wrappers[wrappers.length - 1].classList.add('show-insert-after');
    }
}

function handleOutputDragLeave(e) {
    // 检查是否真的离开了成品区
    const rect = elements.outputPages.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right ||
        e.clientY < rect.top || e.clientY > rect.bottom) {
        clearInsertIndicators();
    }
}

function clearInsertIndicators() {
    document.querySelectorAll('.show-insert-before, .show-insert-after').forEach(el => {
        el.classList.remove('show-insert-before', 'show-insert-after');
    });
    elements.outputPages.classList.remove('show-insert-first');
}

function handleOutputDrop(e) {
    e.preventDefault();
    clearInsertIndicators();

    if (!state.draggedPage) return;

    if (state.draggedPage.type === 'material-page') {
        // 从材料区拖入
        const material = state.materials.find(m => m.id === state.draggedPage.materialId);
        if (material) {
            const page = material.pages.find(p => p.pageNum === state.draggedPage.pageNum);
            if (page) {
                addPageToOutput(material, page, state.insertIndex);
            }
        }
    } else if (state.draggedPage.type === 'output-page') {
        // 成品区内重排
        const fromIndex = state.draggedPage.fromIndex;
        let toIndex = state.insertIndex;

        if (fromIndex !== toIndex && toIndex >= 0) {
            const [removed] = state.outputPages.splice(fromIndex, 1);
            if (toIndex > fromIndex) toIndex--;
            state.outputPages.splice(toIndex, 0, removed);
            renderOutput();
        }
    }

    state.draggedPage = null;
    state.insertIndex = -1;
}

function handleDeleteDrop(e) {
    e.preventDefault();
    elements.deleteZone.classList.remove('drag-over');

    if (state.draggedPage && state.draggedPage.type === 'output-page') {
        removeOutputPage(state.draggedPage.pageId);
        showToast('已删除页面');
    }

    state.draggedPage = null;
}

// ===== 导出 PDF =====
async function exportPDF() {
    if (state.outputPages.length === 0) {
        showToast('请先添加页面', 'error');
        return;
    }

    showLoading('正在合并 PDF...');

    try {
        const { PDFDocument } = PDFLib;
        const mergedPdf = await PDFDocument.create();

        const materialCache = new Map();

        for (let i = 0; i < state.outputPages.length; i++) {
            const page = state.outputPages[i];
            updateProgress((i / state.outputPages.length) * 100);

            let sourcePdf = materialCache.get(page.materialId);
            if (!sourcePdf) {
                const material = state.materials.find(m => m.id === page.materialId);
                if (material) {
                    sourcePdf = await PDFDocument.load(material.data);
                    materialCache.set(page.materialId, sourcePdf);
                }
            }

            if (sourcePdf) {
                const [copiedPage] = await mergedPdf.copyPages(sourcePdf, [page.pageNum - 1]);
                mergedPdf.addPage(copiedPage);
            }
        }

        const pdfBytes = await mergedPdf.save();
        downloadBlob(pdfBytes, 'merged.pdf', 'application/pdf');

        hideLoading();
        showToast('导出成功！', 'success');

    } catch (error) {
        console.error('导出失败:', error);
        hideLoading();
        showToast('导出失败: ' + error.message, 'error');
    }
}

function downloadBlob(data, filename, mimeType) {
    const blob = new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

// ===== 清空 =====
function clearAll() {
    if (state.materials.length === 0 && state.outputPages.length === 0) {
        return;
    }

    if (confirm('确定要清空所有内容吗？')) {
        state.materials = [];
        state.outputPages = [];
        renderMaterials();
        renderOutput();
        updateMaterialsAreaState();
        showToast('已清空');
    }
}

// ===== 工具函数 =====
function generateId() {
    return Math.random().toString(36).substr(2, 9);
}

function showLoading(text = '正在处理...') {
    elements.loadingText.textContent = text;
    elements.progressFill.style.width = '0%';
    elements.loadingOverlay.classList.add('active');
}

function updateProgress(percent) {
    elements.progressFill.style.width = percent + '%';
}

function hideLoading() {
    elements.loadingOverlay.classList.remove('active');
}

function showToast(message, type = '') {
    elements.toast.textContent = message;
    elements.toast.className = 'toast' + (type ? ' ' + type : '');
    elements.toast.classList.add('show');

    setTimeout(() => {
        elements.toast.classList.remove('show');
    }, 2500);
}

// ===== 启动 =====
init();
