import React, { useState, useEffect, useRef } from 'react';
import { Download, Upload, Image as ImageIcon, Type, Settings, Palette, Type as TypeIcon, FileText } from 'lucide-react';
import { WatermarkConfig } from './types';
import { PDFDocument } from 'pdf-lib';

const FONTS = [
  { label: '黑体 (SimHei)', value: 'SimHei, sans-serif' },
  { label: '宋体 (SimSun)', value: 'SimSun, serif' },
  { label: '微软雅黑 (Microsoft YaHei)', value: '"Microsoft YaHei", sans-serif' },
  { label: '楷体 (KaiTi)', value: 'KaiTi, serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imageObj, setImageObj] = useState<HTMLImageElement | null>(null);
  
  const [config, setConfig] = useState<WatermarkConfig>({
    mode: 'text',
    text: 'Gallianz',
    fontFamily: '"Microsoft YaHei", sans-serif',
    fontSize: 50,
    textColor: '#000000',
    imageUrl: null,
    imageScale: 0.1,
    opacity: 0.15,
    rotation: -30,
    gapX: 300,
    gapY: 200,
    stagger: 150,
    isTransparent: true,
    backgroundColor: '#ffffff',
    canvasPreset: 'a4_portrait',
    canvasWidth: 2480,
    canvasHeight: 3508,
    ppi: 300,
  });

  const [isProcessingPdf, setIsProcessingPdf] = useState(false);

  useEffect(() => {
    if (config.mode === 'image' && config.imageUrl) {
      const img = new Image();
      img.onload = () => setImageObj(img);
      img.src = config.imageUrl;
    } else {
      setImageObj(null);
    }
  }, [config.imageUrl, config.mode]);

  const drawWatermarkOnCanvas = (canvas: HTMLCanvasElement, width: number, height: number, forceTransparent: boolean = false) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    if (!config.isTransparent && !forceTransparent) {
      ctx.fillStyle = config.backgroundColor;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.globalAlpha = config.opacity;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const diagonal = Math.sqrt(width * width + height * height);
    const startX = -diagonal / 2;
    const endX = diagonal / 2;
    const startY = -diagonal / 2;
    const endY = diagonal / 2;

    const rad = (config.rotation * Math.PI) / 180;

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(rad);

    for (let y = startY; y < endY; y += config.gapY) {
      const rowIdx = Math.floor((y - startY) / config.gapY);
      const currentStagger = (rowIdx % 2) * config.stagger;
      
      for (let x = startX; x < endX; x += config.gapX) {
        ctx.save();
        ctx.translate(x + currentStagger, y);
        
        if (config.mode === 'text') {
          ctx.fillStyle = config.textColor;
          ctx.font = `${config.fontSize}px ${config.fontFamily}`;
          ctx.fillText(config.text, 0, 0);
        } else if (config.mode === 'image' && imageObj) {
          const imgW = imageObj.width * config.imageScale;
          const imgH = imageObj.height * config.imageScale;
          ctx.drawImage(imageObj, -imgW / 2, -imgH / 2, imgW, imgH);
        }
        
        ctx.restore();
      }
    }

    ctx.restore();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawWatermarkOnCanvas(canvas, config.canvasWidth, config.canvasHeight);
  }, [config, imageObj]);

  const updateConfig = (key: keyof WatermarkConfig, value: any) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  const getPresetDimensions = (preset: WatermarkConfig['canvasPreset'], ppi: number) => {
    const inchW = 8.2677; // A4 width
    const inchH = 11.6929; // A4 height
    switch (preset) {
      case 'a4_portrait': return { w: Math.round(inchW * ppi), h: Math.round(inchH * ppi) };
      case 'a4_landscape': return { w: Math.round(inchH * ppi), h: Math.round(inchW * ppi) };
      case 'square': return { w: ppi * 10, h: ppi * 10 };
      default: return null;
    }
  };

  const handlePresetChange = (preset: WatermarkConfig['canvasPreset']) => {
    setConfig(prev => {
      const dims = getPresetDimensions(preset, prev.ppi);
      if (dims) {
         return { ...prev, canvasPreset: preset, canvasWidth: dims.w, canvasHeight: dims.h };
      }
      return { ...prev, canvasPreset: preset };
    });
  };

  const handlePpiChange = (ppi: number) => {
    setConfig(prev => {
      const dims = getPresetDimensions(prev.canvasPreset, ppi);
      if (dims) {
         return { ...prev, ppi, canvasWidth: dims.w, canvasHeight: dims.h };
      }
      return { ...prev, ppi };
    });
  };

  const handleCustomDimension = (key: 'canvasWidth' | 'canvasHeight', val: string) => {
    const num = parseInt(val, 10);
    if (!isNaN(num) && num > 0) {
       setConfig(prev => ({ ...prev, [key]: num, canvasPreset: 'custom' }));
    }
  };

  const setDensity = (level: 'sparse' | 'normal' | 'dense') => {
    if (level === 'sparse') {
      setConfig(p => ({ ...p, gapX: 1000, gapY: 800, stagger: 500 }));
    } else if (level === 'normal') {
      setConfig(p => ({ ...p, gapX: 600, gapY: 400, stagger: 300 }));
    } else {
      setConfig(p => ({ ...p, gapX: 300, gapY: 200, stagger: 150 }));
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      updateConfig('imageUrl', url);
      updateConfig('mode', 'image');
    }
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `watermark_${config.canvasWidth}x${config.canvasHeight}_${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingPdf(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const pages = pdfDoc.getPages();

      let maxWidth = 0;
      let maxHeight = 0;
      pages.forEach(page => {
        const { width, height } = page.getSize();
        if (width > maxWidth) maxWidth = width;
        if (height > maxHeight) maxHeight = height;
      });

      // Match the current configured PPI scaling
      const pixelWidth = Math.ceil(maxWidth * config.ppi / 72);
      const pixelHeight = Math.ceil(maxHeight * config.ppi / 72);

      const offscreenCanvas = document.createElement('canvas');
      offscreenCanvas.width = pixelWidth;
      offscreenCanvas.height = pixelHeight;

      drawWatermarkOnCanvas(offscreenCanvas, pixelWidth, pixelHeight, true); 

      const dataUrl = offscreenCanvas.toDataURL('image/png');
      const pngBytes = await fetch(dataUrl).then(res => res.arrayBuffer());

      const embeddedImage = await pdfDoc.embedPng(pngBytes);

      pages.forEach(page => {
        const { width, height } = page.getSize();
        page.drawImage(embeddedImage, {
          x: (width - maxWidth) / 2,
          y: (height - maxHeight) / 2,
          width: maxWidth,
          height: maxHeight,
        });
      });

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `watermarked_${file.name}`;
      link.click();
    } catch (error) {
      console.error('Error processing PDF:', error);
      alert('处理 PDF 时发生错误。');
    } finally {
      setIsProcessingPdf(false);
      if (e.target) {
        e.target.value = '';
      }
    }
  };

  return (
    <div className="bg-[#FAF9F6] text-stone-800 min-h-screen flex flex-col font-sans selection:bg-orange-400/30 relative z-0 overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-gradient-to-br from-rose-200/40 to-orange-200/40 rounded-full blur-3xl pointer-events-none -z-10 translate-x-1/3 -translate-y-1/3"></div>
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-gradient-to-tr from-amber-200/40 to-yellow-200/40 rounded-full blur-3xl pointer-events-none -z-10 -translate-x-1/3 translate-y-1/3"></div>

      {/* Header Section */}
      <header className="h-16 px-6 flex items-center justify-between border-b border-white/50 bg-white/40 backdrop-blur-md shrink-0 relative z-20 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-orange-400 to-rose-400 rounded-lg flex items-center justify-center shadow-lg shadow-orange-500/20 border border-orange-200/50">
            <Settings className="w-4 h-4 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-stone-800">Watermark<span className="text-orange-500">PRO</span></h1>
        </div>
        <div className="flex gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-white/60 border border-white/80 rounded-full text-xs font-medium text-stone-600 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"></span>
            引擎: {config.canvasWidth}×{config.canvasHeight} {config.ppi} PPI
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-6 gap-4 lg:gap-6 overflow-y-auto lg:overflow-hidden relative z-10">
        
        {/* Input Controls Card */}
        <section className="lg:col-span-3 lg:row-span-2 bg-white/70 backdrop-blur-xl rounded-3xl border border-white p-5 flex flex-col gap-4 shadow-[0_8px_32px_rgba(251,146,60,0.06)] overflow-y-auto custom-scrollbar">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-400 flex justify-between items-center">
            <span>水印内容</span>
            <div className="flex bg-stone-100/50 p-0.5 rounded-lg border border-white shadow-inner">
               <button onClick={() => updateConfig('mode', 'text')} className={`p-1.5 rounded-md transition-all duration-200 ${config.mode === 'text' ? 'bg-white text-orange-500 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}><TypeIcon className="w-4 h-4" /></button>
               <button onClick={() => updateConfig('mode', 'image')} className={`p-1.5 rounded-md transition-all duration-200 ${config.mode === 'image' ? 'bg-white text-orange-500 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}><ImageIcon className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="space-y-3 flex-1">
            {config.mode === 'text' ? (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <label className="block text-sm font-medium text-stone-600 mb-2">文字内容</label>
                <input
                  type="text"
                  value={config.text}
                  onChange={e => updateConfig('text', e.target.value)}
                  className="w-full bg-white/60 border border-white/80 rounded-xl px-4 py-2.5 text-sm text-stone-800 focus:ring-2 focus:ring-orange-400/50 focus:border-orange-400/50 outline-none transition-all placeholder-stone-400 shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]"
                  placeholder="请输入文字..."
                />
              </div>
            ) : (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <label className="block text-sm font-medium text-stone-600 mb-2">上传图片</label>
                <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-orange-200/50 rounded-xl cursor-pointer hover:bg-orange-50/50 transition-colors bg-stone-50/50 group">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6 text-stone-400 group-hover:text-orange-500 transition-colors">
                    <Upload className="w-6 h-6 mb-2 text-stone-300 group-hover:text-orange-400 transition-colors" />
                    <p className="text-xs font-medium">点击或拖拽图片</p>
                  </div>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                 {config.imageUrl && (
                  <p className="text-[10px] text-emerald-500 mt-2 flex items-center gap-1.5 uppercase tracking-wider font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] inline-block"></span> 图片已加载
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Styling Controls Card */}
        <section className="lg:col-span-3 lg:row-span-4 bg-white/70 backdrop-blur-xl rounded-3xl border border-white p-5 flex flex-col gap-4 shadow-[0_8px_32px_rgba(251,146,60,0.06)] overflow-y-auto custom-scrollbar">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-400">视觉样式</div>
          <div className="space-y-5">
            {config.mode === 'text' && (
              <div className="space-y-5 animate-in fade-in duration-300">
                <div>
                  <label className="block text-sm font-medium text-stone-600 mb-2">字体</label>
                  <select
                    value={config.fontFamily}
                    onChange={e => updateConfig('fontFamily', e.target.value)}
                    className="w-full bg-white/60 border border-white/80 rounded-xl px-4 py-2.5 text-sm text-stone-800 focus:ring-2 focus:ring-orange-400/50 focus:border-orange-400/50 outline-none transition-all appearance-none shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]"
                  >
                    {FONTS.map(f => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-2 text-stone-600 font-medium"><span>字体大小</span><span className="font-mono text-xs bg-stone-100 px-2 py-0.5 rounded-full border border-white">{config.fontSize}px</span></div>
                  <input
                    type="range"
                    min="10" max="1000" step="1"
                    value={config.fontSize}
                    onChange={e => updateConfig('fontSize', Number(e.target.value))}
                    className="w-full h-1.5 bg-stone-200 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-orange-400 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer cursor-pointer [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(251,146,60,0.4)] border border-white/80 shadow-inner"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-600 mb-2">颜色</label>
                  <div className="flex items-center gap-3">
                    <div className="relative p-0.5 rounded-lg border border-white bg-stone-100 shadow-inner">
                      <input
                        type="color"
                        value={config.textColor}
                        onChange={e => updateConfig('textColor', e.target.value)}
                        className="w-10 h-10 p-0 border-0 rounded-md cursor-pointer overflow-hidden bg-transparent"
                      />
                    </div>
                    <span className="text-sm text-stone-500 uppercase font-mono tracking-wider font-medium">{config.textColor}</span>
                  </div>
                </div>
              </div>
            )}
            
            {config.mode === 'image' && (
               <div className="animate-in fade-in duration-300">
                  <div className="flex justify-between text-sm mb-2 text-stone-600 font-medium"><span>图片缩放</span><span className="font-mono text-xs bg-stone-100 px-2 py-0.5 rounded-full border border-white">{(config.imageScale * 100).toFixed(0)}%</span></div>
                  <input
                    type="range"
                    min="0.05" max="5" step="0.05"
                    value={config.imageScale}
                    onChange={e => updateConfig('imageScale', Number(e.target.value))}
                    className="w-full h-1.5 bg-stone-200 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-orange-400 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer cursor-pointer [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(251,146,60,0.4)] border border-white/80 shadow-inner"
                  />
                </div>
            )}

            <div>
              <div className="flex justify-between text-sm mb-2 text-stone-600 font-medium"><span>不透明度</span><span className="font-mono text-xs bg-stone-100 px-2 py-0.5 rounded-full border border-white">{(config.opacity * 100).toFixed(0)}%</span></div>
               <input
                type="range"
                min="0.01" max="1" step="0.01"
                value={config.opacity}
                onChange={e => updateConfig('opacity', Number(e.target.value))}
                className="w-full h-1.5 bg-stone-200 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-orange-400 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer cursor-pointer [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(251,146,60,0.4)] border border-white/80 shadow-inner"
              />
            </div>
          </div>
        </section>

        {/* Preview Display Card (Large) */}
        <section className="lg:col-span-6 lg:row-span-6 bg-white/40 rounded-3xl border border-white p-4 flex flex-col shadow-[0_8px_32px_rgba(251,146,60,0.06)] relative min-h-[400px] overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#f973160a_1px,transparent_1px),linear-gradient(to_bottom,#f973160a_1px,transparent_1px)] bg-[size:32px_32px]"></div>
          <div className="absolute top-6 left-6 z-10 px-3 py-1.5 bg-white/80 backdrop-blur-md rounded-lg border border-white text-[10px] uppercase font-bold tracking-widest text-stone-500 shadow-sm">实时画布预览</div>
          <div className="flex-1 flex items-center justify-center overflow-hidden py-8 relative z-10 p-4">
            <div className="relative transition-all h-full max-h-full flex items-center justify-center" style={{ aspectRatio: `${config.canvasWidth}/${config.canvasHeight}` }}>
              <div className="absolute inset-0 bg-orange-400/5 blur-[40px] rounded-full"></div>
              <canvas 
                ref={canvasRef} 
                width={config.canvasWidth} 
                height={config.canvasHeight} 
                className="w-auto h-auto max-w-full max-h-full block bg-white relative z-10 rounded-sm" 
                style={{ boxShadow: '0 25px 50px -12px rgba(251,146,60, 0.15), 0 0 0 1px rgba(255,255,255,1)' }}
              />
            </div>
          </div>
          <div className="h-12 border-t border-white/50 mt-2 flex items-center justify-between px-2 shrink-0 relative z-10">
            <div className="flex gap-4 text-[11px] text-stone-500 font-bold uppercase tracking-wider">
              <span>缩放: 自动适应</span>
              <span>{config.canvasWidth} × {config.canvasHeight} px</span>
            </div>
          </div>
        </section>

        {/* Layout Controls Card */}
        <section className="lg:col-span-3 lg:row-span-3 bg-white/70 backdrop-blur-xl rounded-3xl border border-white p-5 flex flex-col gap-4 shadow-[0_8px_32px_rgba(251,146,60,0.06)] overflow-y-auto custom-scrollbar">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-400">布局与排列</div>
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-stone-600 mb-2">紧凑密集度</label>
              <div className="flex gap-2">
                <button onClick={() => setDensity('sparse')} className="flex-1 py-1.5 bg-white/60 hover:bg-white border border-white/80 rounded-xl text-xs font-medium text-stone-600 transition-colors shadow-sm">稀疏</button>
                <button onClick={() => setDensity('normal')} className="flex-1 py-1.5 bg-white/60 hover:bg-white border border-white/80 rounded-xl text-xs font-medium text-stone-600 transition-colors shadow-sm">适中</button>
                <button onClick={() => setDensity('dense')} className="flex-1 py-1.5 bg-white/60 hover:bg-white border border-white/80 rounded-xl text-xs font-medium text-stone-600 transition-colors shadow-sm">紧凑</button>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-2 text-stone-600 font-medium"><span>旋转角度</span><span className="font-mono text-xs bg-stone-100 px-2 py-0.5 rounded-full border border-white">{config.rotation}°</span></div>
              <input
                type="range"
                min="-180" max="180" step="1"
                value={config.rotation}
                onChange={e => updateConfig('rotation', Number(e.target.value))}
                 className="w-full h-1.5 bg-stone-200 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-orange-400 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer cursor-pointer [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(251,146,60,0.4)] border border-white/80 shadow-inner"
              />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2 text-stone-600 font-medium"><span>横向间距</span><span className="font-mono text-xs bg-stone-100 px-2 py-0.5 rounded-full border border-white">{config.gapX}px</span></div>
              <input
                type="range"
                min="50" max="2000" step="10"
                value={config.gapX}
                onChange={e => updateConfig('gapX', Number(e.target.value))}
                 className="w-full h-1.5 bg-stone-200 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-orange-400 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer cursor-pointer [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(251,146,60,0.4)] border border-white/80 shadow-inner"
              />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2 text-stone-600 font-medium"><span>纵向间距</span><span className="font-mono text-xs bg-stone-100 px-2 py-0.5 rounded-full border border-white">{config.gapY}px</span></div>
              <input
                type="range"
                min="50" max="2000" step="10"
                value={config.gapY}
                onChange={e => updateConfig('gapY', Number(e.target.value))}
                 className="w-full h-1.5 bg-stone-200 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-orange-400 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer cursor-pointer [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(251,146,60,0.4)] border border-white/80 shadow-inner"
              />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2 text-stone-600 font-medium"><span>交错偏移</span><span className="font-mono text-xs bg-stone-100 px-2 py-0.5 rounded-full border border-white">{config.stagger}px</span></div>
              <input
                type="range"
                min="0" max="3000" step="10"
                value={config.stagger}
                onChange={e => updateConfig('stagger', Number(e.target.value))}
                 className="w-full h-1.5 bg-stone-200 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-orange-400 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer cursor-pointer [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(251,146,60,0.4)] border border-white/80 shadow-inner"
              />
            </div>
            <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-stone-600">透明背景</span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" checked={config.isTransparent} onChange={e => updateConfig('isTransparent', e.target.checked)} className="sr-only peer" />
                      <div className="w-9 h-5 bg-stone-200 border border-white/80 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[2px] after:bg-white peer-checked:after:bg-white after:border-transparent after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-orange-400 peer-checked:border-orange-400 shadow-inner"></div>
                    </label>
                </div>
                {!config.isTransparent && (
                    <div className="flex items-center justify-between animate-in fade-in slide-in-from-top-1">
                        <span className="text-sm font-medium text-stone-600">背景颜色</span>
                        <div className="relative p-0.5 rounded-lg border border-white bg-stone-100 shadow-inner">
                          <input
                              type="color"
                              value={config.backgroundColor}
                              onChange={e => updateConfig('backgroundColor', e.target.value)}
                              className="w-8 h-8 p-0 border-0 bg-transparent rounded cursor-pointer overflow-hidden"
                          />
                        </div>
                    </div>
                )}
            </div>
          </div>
        </section>

        {/* Canvas & Export Specs Card */}
        <section className="lg:col-span-3 lg:row-span-3 bg-white/70 backdrop-blur-xl rounded-3xl border border-white p-5 flex flex-col gap-4 shadow-[0_8px_32px_rgba(251,146,60,0.06)] overflow-y-auto custom-scrollbar">
           <div className="text-xs font-bold uppercase tracking-widest text-stone-400">画布与导出</div>
           <div className="space-y-4 mb-2 flex-1 pt-2">
            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1.5">预设尺寸</label>
              <select 
                value={config.canvasPreset} 
                onChange={e => handlePresetChange(e.target.value as WatermarkConfig['canvasPreset'])}
                className="w-full bg-white/60 border border-white/80 rounded-xl px-4 py-2.5 text-sm text-stone-800 focus:ring-2 focus:ring-orange-400/50 outline-none transition-all appearance-none shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]"
              >
                <option value="a4_portrait">A4 纵向 (Portrait)</option>
                <option value="a4_landscape">A4 横向 (Landscape)</option>
                <option value="square">正方形 (Square)</option>
                <option value="custom">自定义 (Custom)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1.5">像素密度 (PPI)</label>
              <select 
                value={config.ppi} 
                onChange={e => handlePpiChange(Number(e.target.value))}
                className="w-full bg-white/60 border border-white/80 rounded-xl px-4 py-2.5 text-sm text-stone-800 focus:ring-2 focus:ring-orange-400/50 outline-none transition-all appearance-none shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]"
              >
                <option value={200}>200 PPI (标准)</option>
                <option value={300}>300 PPI (打印/高清)</option>
                <option value={600}>600 PPI (超清)</option>
                <option value={1200}>1200 PPI (极致)</option>
              </select>
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-sm font-medium text-stone-600 mb-1.5">宽度 (px)</label>
                <input type="number" value={config.canvasWidth} onChange={e => handleCustomDimension('canvasWidth', e.target.value)} disabled={config.canvasPreset !== 'custom'} className="w-full bg-white/60 border border-white/80 rounded-xl px-3 py-2 text-sm text-stone-800 focus:ring-2 focus:ring-orange-400/50 outline-none transition-all shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] disabled:opacity-50 disabled:bg-stone-100/50" />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium text-stone-600 mb-1.5">高度 (px)</label>
                <input type="number" value={config.canvasHeight} onChange={e => handleCustomDimension('canvasHeight', e.target.value)} disabled={config.canvasPreset !== 'custom'} className="w-full bg-white/60 border border-white/80 rounded-xl px-3 py-2 text-sm text-stone-800 focus:ring-2 focus:ring-orange-400/50 outline-none transition-all shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] disabled:opacity-50 disabled:bg-stone-100/50" />
              </div>
            </div>
          </div>
          <div className="mt-auto space-y-3">
            <button onClick={handleDownload} className="w-full py-3.5 bg-gradient-to-r from-orange-400 to-rose-400 hover:from-orange-500 hover:to-rose-500 text-white rounded-xl font-bold shadow-lg shadow-orange-500/25 border border-orange-400/50 transition-all flex items-center justify-center gap-2 active:scale-[0.98]">
              <Download className="w-5 h-5" /> 下载水印图片
            </button>
            <label className={`w-full py-3.5 bg-white hover:bg-stone-50 text-stone-700 rounded-xl font-bold shadow-sm shadow-stone-200 border border-stone-200 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] ${isProcessingPdf ? 'opacity-50 pointer-events-none' : ''}`}>
              <FileText className="w-5 h-5 text-orange-400" /> {isProcessingPdf ? '处理中...' : '为 PDF 添加水印'}
              <input type="file" accept="application/pdf" className="hidden" onChange={handlePdfUpload} disabled={isProcessingPdf} />
            </label>
          </div>
        </section>

      </main>
    </div>
  );
}
