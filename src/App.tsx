import React, { useState, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Upload, Image as ImageIcon, Wand2, Loader2, Download, AlertCircle, Sparkles, LayoutTemplate } from 'lucide-react';

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

const MOCKUPS = [
  {
    id: 'tshirt',
    name: 'T-Shirt',
    image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80',
    logoStyle: { top: '35%', left: '50%', transform: 'translate(-50%, -50%)', width: '20%' }
  },
  {
    id: 'mug',
    name: 'Coffee Mug',
    image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80',
    logoStyle: { top: '55%', left: '50%', transform: 'translate(-50%, -50%)', width: '25%' }
  },
  {
    id: 'totebag',
    name: 'Tote Bag',
    image: 'https://images.unsplash.com/photo-1597423244037-519742d0a9f0?auto=format&fit=crop&w=800&q=80',
    logoStyle: { top: '60%', left: '50%', transform: 'translate(-50%, -50%)', width: '30%' }
  }
];

function DropZone({ onFile, label }: { onFile: (file: File) => void, label: string }) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors ${isDragging ? 'border-indigo-500 bg-indigo-500/10' : 'border-zinc-700 hover:border-zinc-500 hover:bg-zinc-800/50'}`}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.[0]) onFile(e.dataTransfer.files[0]);
      }}
      onClick={() => fileInputRef.current?.click()}
    >
      <input type="file" className="hidden" ref={fileInputRef} accept="image/*" onChange={(e) => {
        if (e.target.files?.[0]) onFile(e.target.files[0]);
      }} />
      <Upload className="w-10 h-10 mx-auto mb-4 text-zinc-400" />
      <p className="text-zinc-300 font-medium">{label}</p>
      <p className="text-zinc-500 text-sm mt-2">Drag and drop or click to browse</p>
    </div>
  );
}

function MockupsTab() {
  const [logo, setLogo] = useState<string | null>(null);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => setLogo(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-white mb-2">Product Mockups</h2>
        <p className="text-zinc-400">Upload your logo to see it on various products.</p>
      </div>

      {!logo ? (
        <DropZone onFile={handleFile} label="Upload your logo (PNG with transparency recommended)" />
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-zinc-800 rounded-lg p-2 flex items-center justify-center">
                <img src={logo} alt="Logo" className="max-w-full max-h-full object-contain" />
              </div>
              <button onClick={() => setLogo(null)} className="text-sm text-zinc-400 hover:text-white">
                Change Logo
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {MOCKUPS.map(mockup => (
              <div key={mockup.id} className="bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800">
                <div className="relative aspect-square bg-zinc-800">
                  <img src={mockup.image} alt={mockup.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  <img 
                    src={logo} 
                    alt="Logo overlay" 
                    className="absolute object-contain drop-shadow-md"
                    style={mockup.logoStyle}
                  />
                </div>
                <div className="p-4">
                  <h3 className="font-medium text-white">{mockup.name}</h3>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AIEditorTab() {
  const [image, setImage] = useState<{ data: string; mimeType: string; url: string } | null>(null);
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const resultStr = e.target?.result as string;
      const [prefix, data] = resultStr.split(',');
      const mimeType = prefix.split(':')[1].split(';')[0];
      setImage({ data, mimeType, url: resultStr });
      setResult(null);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (!image || !prompt) return;
    setLoading(true);
    setError(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            { inlineData: { data: image.data, mimeType: image.mimeType } },
            { text: prompt }
          ]
        }
      });
      
      let foundImage = false;
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          setResult(`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`);
          foundImage = true;
          break;
        }
      }
      if (!foundImage) throw new Error("No image generated. The model might have refused the prompt.");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-white mb-2">AI Image Editor</h2>
        <p className="text-zinc-400">Upload an image and describe how you want to edit it using Gemini 2.5 Flash Image.</p>
      </div>

      {!image ? (
        <DropZone onFile={handleFile} label="Upload an image to edit" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div className="bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800 relative aspect-square">
              <img src={image.url} alt="Original" className="w-full h-full object-contain" />
              <button 
                onClick={() => { setImage(null); setResult(null); }}
                className="absolute top-4 right-4 bg-black/50 hover:bg-black/70 text-white px-3 py-1.5 rounded-lg text-sm backdrop-blur-sm transition-colors"
              >
                Change Image
              </button>
            </div>
            
            <div className="space-y-4">
              <label className="block text-sm font-medium text-zinc-300">Edit Prompt</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g., Add a retro filter, make it look like a painting..."
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-4 text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none h-32"
              />
              <button
                onClick={handleGenerate}
                disabled={loading || !prompt}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white font-medium py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                {loading ? 'Generating...' : 'Edit Image'}
              </button>
              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <p className="text-sm">{error}</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-zinc-900 rounded-2xl border border-zinc-800 flex items-center justify-center aspect-square overflow-hidden relative">
            {result ? (
              <>
                <img src={result} alt="Result" className="w-full h-full object-contain" />
                <a 
                  href={result} 
                  download="edited-image.png"
                  className="absolute bottom-4 right-4 bg-indigo-600 hover:bg-indigo-700 text-white p-3 rounded-full shadow-lg transition-transform hover:scale-105"
                >
                  <Download className="w-5 h-5" />
                </a>
              </>
            ) : (
              <div className="text-center text-zinc-500">
                <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>Edited image will appear here</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function AIGeneratorTab() {
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState('1K');
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt) return;
    setLoading(true);
    setError(null);
    try {
      if (window.aistudio) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        if (!hasKey) {
          await window.aistudio.openSelectKey();
        }
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-image-preview',
        contents: {
          parts: [{ text: prompt }]
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
            imageSize: size
          }
        }
      });
      
      let foundImage = false;
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          setResult(`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`);
          foundImage = true;
          break;
        }
      }
      if (!foundImage) throw new Error("No image generated. The model might have refused the prompt.");
    } catch (err: any) {
      if (err.message?.includes('Requested entity was not found')) {
        if (window.aistudio) {
          await window.aistudio.openSelectKey();
          setError("Please select a valid paid API key and try again.");
        }
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-white mb-2">Pro Image Generator</h2>
        <p className="text-zinc-400">Generate high-quality images using Gemini 3 Pro Image Preview.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="space-y-4">
            <label className="block text-sm font-medium text-zinc-300">Image Prompt</label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., A futuristic city skyline at sunset, cyberpunk style, highly detailed..."
              className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-4 text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none h-40"
            />
            
            <div className="space-y-2">
              <label className="block text-sm font-medium text-zinc-300">Resolution</label>
              <div className="grid grid-cols-3 gap-3">
                {['1K', '2K', '4K'].map((s) => (
                  <button
                    key={s}
                    onClick={() => setSize(s)}
                    className={`py-2 px-4 rounded-lg border text-sm font-medium transition-colors ${
                      size === s 
                        ? 'bg-indigo-600 border-indigo-500 text-white' 
                        : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={loading || !prompt}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white font-medium py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 mt-4"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
              {loading ? 'Generating...' : 'Generate Image'}
            </button>
            
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <p className="text-sm">{error}</p>
              </div>
            )}
            
            <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-start gap-3 text-blue-400">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-sm">Note: This feature requires a paid Gemini API key selected via the AI Studio interface.</p>
            </div>
          </div>
        </div>

        <div className="bg-zinc-900 rounded-2xl border border-zinc-800 flex items-center justify-center aspect-square overflow-hidden relative">
          {result ? (
            <>
              <img src={result} alt="Generated result" className="w-full h-full object-contain" />
              <a 
                href={result} 
                download={`generated-${size}.png`}
                className="absolute bottom-4 right-4 bg-indigo-600 hover:bg-indigo-700 text-white p-3 rounded-full shadow-lg transition-transform hover:scale-105"
              >
                <Download className="w-5 h-5" />
              </a>
            </>
          ) : (
            <div className="text-center text-zinc-500">
              <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p>Generated image will appear here</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('mockups');

  return (
    <div className="flex h-screen bg-black text-zinc-100 font-sans selection:bg-indigo-500/30">
      {/* Sidebar */}
      <div className="w-64 bg-zinc-950 border-r border-zinc-800 flex flex-col shrink-0">
        <div className="p-6 flex items-center gap-3 text-white font-semibold text-xl tracking-tight">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          Studio AI
        </div>
        
        <nav className="flex-1 px-4 py-4 space-y-1">
          <button
            onClick={() => setActiveTab('mockups')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
              activeTab === 'mockups' ? 'bg-indigo-600/10 text-indigo-400' : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <LayoutTemplate className="w-5 h-5" />
            Product Mockups
          </button>
          <button
            onClick={() => setActiveTab('editor')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
              activeTab === 'editor' ? 'bg-indigo-600/10 text-indigo-400' : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <ImageIcon className="w-5 h-5" />
            AI Image Editor
          </button>
          <button
            onClick={() => setActiveTab('generator')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
              activeTab === 'generator' ? 'bg-indigo-600/10 text-indigo-400' : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <Wand2 className="w-5 h-5" />
            Pro Generator
          </button>
        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-8 lg:p-12">
        {activeTab === 'mockups' && <MockupsTab />}
        {activeTab === 'editor' && <AIEditorTab />}
        {activeTab === 'generator' && <AIGeneratorTab />}
      </div>
    </div>
  );
}
