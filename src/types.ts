export interface WatermarkConfig {
  mode: 'text' | 'image';
  text: string;
  fontFamily: string;
  fontSize: number;
  textColor: string;
  imageUrl: string | null;
  imageScale: number;
  opacity: number;
  rotation: number;
  gapX: number;
  gapY: number;
  stagger: number;
  isTransparent: boolean;
  backgroundColor: string;
  canvasPreset: 'a4_portrait' | 'a4_landscape' | 'square' | 'custom';
  canvasWidth: number;
  canvasHeight: number;
  ppi: number;
}
