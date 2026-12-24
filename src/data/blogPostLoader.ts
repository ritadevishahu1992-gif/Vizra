import type { BlogPost } from './blog/types';
import { getPublishedBlogSummary } from './blogSummaries';

const loadedPostsBySlug = new Map<string, BlogPost>();

export function getPreloadedBlogPost(slug?: string): BlogPost | undefined {
  if (!slug) return undefined;
  return loadedPostsBySlug.get(slug);
}

/**
 * Dynamically imports a single static blog monograph chunk on demand (~100 KB)
 * so client views never bundle all 30 full article bodies upfront.
 */
export async function loadPublishedBlogPost(slug?: string): Promise<BlogPost | undefined> {
  if (!slug) return undefined;
  const cached = loadedPostsBySlug.get(slug);
  if (cached) return cached;
  const summary = getPublishedBlogSummary(slug);
  if (!summary) return undefined;

  let loaded: BlogPost | undefined;
  switch (slug) {
    case "evolution-of-artificial-intelligence-rules-to-generative-ai":
      loaded = (await import('./blog/article01')).article01;
      break;
    case "what-is-artificial-intelligence-complete-guide":
      loaded = (await import('./blog/article02')).article02;
      break;
    case "machine-learning-explained-how-machines-learn-from-data":
      loaded = (await import('./blog/article03')).article03;
      break;
    case "deep-learning-understanding-modern-ai":
      loaded = (await import('./blog/article04')).article04;
      break;
    case "neural-networks-explained-how-ai-processes-information":
      loaded = (await import('./blog/article05')).article05;
      break;
    case "history-of-computing-and-role-in-artificial-intelligence":
      loaded = (await import('./blog/article06')).article06;
      break;
    case "supervised-unsupervised-reinforcement-learning-explained":
      loaded = (await import('./blog/article07')).article07;
      break;
    case "how-data-powers-modern-artificial-intelligence":
      loaded = (await import('./blog/article08')).article08;
      break;
    case "natural-language-processing-how-machines-understand-human-language":
      loaded = (await import('./blog/article09')).article09;
      break;
    case "computer-vision-how-ai-interprets-images-and-videos":
      loaded = (await import('./blog/article10')).article10;
      break;
    case "how-machine-learning-models-are-trained":
      loaded = (await import('./blog/article11')).article11;
      break;
    case "understanding-algorithms-foundation-of-intelligent-systems":
      loaded = (await import('./blog/article12')).article12;
      break;
    case "gradient-descent-and-backpropagation-explained":
      loaded = (await import('./blog/article13')).article13;
      break;
    case "overfitting-and-underfitting-in-machine-learning":
      loaded = (await import('./blog/article14')).article14;
      break;
    case "what-are-foundation-models":
      loaded = (await import('./blog/article15')).article15;
      break;
    case "understanding-transformers-architecture-behind-modern-ai":
      loaded = (await import('./blog/article16')).article16;
      break;
    case "how-ai-models-evaluate-and-generate-predictions":
      loaded = (await import('./blog/article17')).article17;
      break;
    case "narrow-ai-vs-general-ai-vs-superintelligence":
      loaded = (await import('./blog/article18')).article18;
      break;
    case "edge-ai-bringing-artificial-intelligence-to-everyday-devices":
      loaded = (await import('./blog/article19')).article19;
      break;
    case "future-of-machine-learning-and-intelligent-computing":
      loaded = (await import('./blog/article20')).article20;
      break;
    case "what-is-generative-ai-and-how-does-it-work":
      loaded = (await import('./blog/article21')).article21;
      break;
    case "large-language-models-technology-behind-ai-chatbots":
      loaded = (await import('./blog/article22')).article22;
      break;
    case "how-ai-image-generation-works":
      loaded = (await import('./blog/article23')).article23;
      break;
    case "how-ai-video-generation-is-transforming-digital-media":
      loaded = (await import('./blog/article24')).article24;
      break;
    case "understanding-multimodal-artificial-intelligence":
      loaded = (await import('./blog/article25')).article25;
      break;
    case "how-ai-voice-and-speech-generation-work":
      loaded = (await import('./blog/article26')).article26;
      break;
    case "prompt-engineering-communicating-effectively-with-ai":
      loaded = (await import('./blog/article27')).article27;
      break;
    case "understanding-tokens-context-windows-ai-memory":
      loaded = (await import('./blog/article28')).article28;
      break;
    case "fine-tuning-vs-rag-adapting-ai-models":
      loaded = (await import('./blog/article29')).article29;
      break;
    case "limitations-of-generative-ai-hallucinations-bias-reliability":
      loaded = (await import('./blog/article30')).article30;
      break;
    case "why-vpn-doesnt-make-you-anonymous":
      loaded = (await import('./blog/article31')).article31;
      break;
    case "why-usb-c-cables-differ-in-speed":
      loaded = (await import('./blog/article32')).article32;
      break;
    case "how-to-build-ai-agent-n8n-gemini-2027":
      loaded = (await import('./blog/article33')).article33;
      break;
    default:
      return undefined;
  }

  if (loaded) {
    loadedPostsBySlug.set(slug, loaded);
  }
  return loaded;
}
