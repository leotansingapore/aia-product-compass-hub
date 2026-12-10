// VideoLearningInterface — main video player + course sidebar
import { useState, useRef, useEffect, useMemo, useCallback, memo, lazy, Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronLeft, ChevronRight, Check, FileText, ChevronDown, Link2, SquarePen, CheckCircle2, Circle, List, X, Play } from 'lucide-react';
import { useVideoProgress } from '@/hooks/useVideoProgress';
import { VideosByCategory } from '@/components/video-editing/VideosByCategory';
import { useIsMobile } from '@/hooks/use-mobile';
import { useTabTrap } from '@/hooks/useTabTrap';
import type { TrainingVideo } from '@/hooks/useProducts';
import { getVideoSlug } from '@/utils/slugUtils';
import { useParams, useNavigate } from 'react-router-dom';
// Markdown surface lazy-loaded — see LessonRichMarkdown.tsx for the bundled deps.
// Each rich-content block on this page suspends until the chunk lands, but the
// rest of the lesson UI (video player, sidebar, action steps) paints immediately.
import { useAdmin } from '@/hooks/useAdmin';
import { useGamification } from '@/hooks/useGamification';
import type { InlineQuizOutcome } from '@/components/quiz/InlineQuiz';
import { useLessonActionStepProgress } from '@/hooks/useLessonActionStepProgress';
import { LessonActionStepsPanel } from '@/components/cmfas/LessonActionStepsPanel';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cleanTranscript } from '@/lib/utils';

const InlineQuiz = lazy(() => import('@/components/quiz/InlineQuiz').then(m => ({ default: m.InlineQuiz })));
const InlineAssignment = lazy(() => import('@/components/assignments/InlineAssignment'));
const LessonRichMarkdown = lazy(() =>
  import('@/components/product-detail/LessonRichMarkdown').then(m => ({ default: m.LessonRichMarkdown })),
);

interface VideoLearningInterfaceProps {
  videos: TrainingVideo[];
  productId: string;
  onClose: () => void;
  initialVideoIndex?: number;
  moduleId?: string;
  moduleType?: 'product' | 'cmfas';
  /**
   * Real category of the product these lessons belong to. Passed straight
   * through to the gamification record so `learning_progress.category_id` is
   * a genuine category rather than a slice of the product id. CMFAS modules
   * have no category and correctly leave this undefined.
   */
  categoryId?: string | null;
}

function getVideoEmbedInfo(url: string) {
  const youtubeMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
  if (youtubeMatch) {
    return { embedUrl: `https://www.youtube.com/embed/${youtubeMatch[1]}?enablejsapi=1`, type: 'youtube' };
  }
  const loomMatch = url.match(/loom\.com\/share\/([a-f0-9]+)/);
  if (loomMatch) {
    return { embedUrl: `https://www.loom.com/embed/${loomMatch[1]}`, type: 'loom' };
  }
  const vimeoMatch = url.match(/vimeo\.com\/(?:manage\/videos\/|channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|video\/)?(\d+)(?:\/([a-f0-9]+))?(?:$|\/|\?)/);
  if (vimeoMatch) {
    const hash = vimeoMatch[4] ? `?h=${vimeoMatch[4]}` : '';
    return { embedUrl: `https://player.vimeo.com/video/${vimeoMatch[3]}${hash}`, type: 'vimeo' };
  }
  // Direct MP4 URLs
  const mp4Match = url.match(/\.mp4(\?|$|#)/i);
  if (mp4Match) {
    return { embedUrl: url, type: 'mp4' };
  }
  return null;
}

export const VideoLearningInterface = memo(function VideoLearningInterface({
  videos,
  productId,
  onClose,
  initialVideoIndex = 0,
  moduleId,
  moduleType = 'product',
  categoryId,
}: VideoLearningInterfaceProps) {
  const [currentVideoIndex, setCurrentVideoIndex] = useState(initialVideoIndex);
  // Real <video> playback state. Only ever set from the element's own
  // play/pause/ended events — never guessed.
  const [isPlaying, setIsPlaying] = useState(false);
  // Fallback signal for third-party iframe embeds (YouTube/Loom/Vimeo). We
  // cannot observe play/pause across the iframe boundary without loading each
  // provider's JS SDK, so we deliberately do NOT pretend to know whether the
  // clip is rolling. Instead we count elapsed time only while this lesson is
  // open AND the tab is actually in the foreground. That is "time on lesson",
  // not "time watched" — treat the number accordingly.
  const [isTabVisible, setIsTabVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState === 'visible',
  );
  const [watchTime, setWatchTime] = useState(0);
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [shouldAutoplay, setShouldAutoplay] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const miniNavRef = useRef<HTMLDivElement>(null);
  // The lesson covers the app header, sidebar and tab bar, so Tab must not wander into them.
  const viewRef = useRef<HTMLDivElement>(null);
  useTabTrap(viewRef);
  const isMobile = useIsMobile();
  const { productSlugOrId } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();
  const { recordQuizCompletion } = useGamification();

  const { getVideoProgress, markVideoComplete, updateVideoProgress, updateWatchTime, getCourseProgress, loading: progressLoading } = useVideoProgress(productId);

  // Guards against a double-click firing two completion writes before the
  // first one has landed. The ref is the real gate (state updates are async and
  // would let a fast second click through); the state only drives the disabled
  // styling on the button.
  const completeInFlightRef = useRef(false);
  const [isTogglingComplete, setIsTogglingComplete] = useState(false);

  const handleToggleComplete = useCallback(async (videoId: string, currentlyCompleted: boolean) => {
    if (completeInFlightRef.current) return;
    completeInFlightRef.current = true;
    setIsTogglingComplete(true);
    try {
      if (currentlyCompleted) {
        await updateVideoProgress(videoId, { completed: false, completion_percentage: 0 });
      } else {
        await markVideoComplete(videoId);
      }
    } finally {
      completeInFlightRef.current = false;
      setIsTogglingComplete(false);
    }
  }, [markVideoComplete, updateVideoProgress]);

  const safeVideoIndex = useMemo(() => {
    if (videos.length === 0) return 0;
    return Math.min(Math.max(currentVideoIndex, 0), videos.length - 1);
  }, [currentVideoIndex, videos.length]);

  const currentVideo = videos[safeVideoIndex] ?? null;
  const currentVideoId = currentVideo?.id;
  const currentVideoUrl = currentVideo?.url ?? '';
  const currentVideoRichContent = currentVideo?.rich_content?.trim() ?? '';
  const videoInfo = useMemo(() => (currentVideoUrl ? getVideoEmbedInfo(currentVideoUrl) : null), [currentVideoUrl]);
  // Only a native <video> gives us real play/pause/ended events.
  const hasNativePlaybackEvents = videoInfo?.type === 'mp4';

  // Auto-complete handler for quiz/assignment items
  const handleItemComplete = useCallback(async () => {
    const activeVideo = videos[safeVideoIndex];
    if (activeVideo?.id) {
      await markVideoComplete(activeVideo.id);
    }
  }, [videos, safeVideoIndex, markVideoComplete]);

  // Quiz submit. Marking the lesson complete is only half of it — the attempt
  // also has to be recorded so the learner gets XP and an achievement check.
  // Passing videoId scopes the once-per-day XP limit to THIS lesson, so the
  // other quizzes in the same course still earn today.
  const handleQuizComplete = useCallback(async (outcome: InlineQuizOutcome) => {
    const activeVideo = videos[safeVideoIndex];
    if (!activeVideo?.id) return;
    await markVideoComplete(activeVideo.id);
    await recordQuizCompletion({
      productId,
      categoryId,
      videoId: activeVideo.id,
      score: outcome.score,
      totalQuestions: outcome.totalQuestions,
      isPerfectScore: outcome.totalQuestions > 0 && outcome.score === outcome.totalQuestions,
    });
  }, [videos, safeVideoIndex, markVideoComplete, recordQuizCompletion, productId, categoryId]);

  const currentProgress = useMemo(
    () => (currentVideoId ? getVideoProgress(currentVideoId) : undefined),
    [getVideoProgress, currentVideoId]
  );
  const courseProgress = useMemo(() => getCourseProgress(videos.length), [getCourseProgress, videos.length]);

  // Action-step gating. Only CMFAS lessons currently author action steps; for
  // other products `action_steps` is undefined and the gate collapses to a
  // no-op (no panel rendered, Mark Complete stays un-gated).
  const actionSteps = currentVideo?.action_steps ?? [];
  const { allCompleted: allActionStepsCompleted } = useLessonActionStepProgress(
    productId,
    currentVideoId ?? '',
  );
  const actionStepsBlockComplete =
    !isAdmin
    && moduleType === 'cmfas'
    && actionSteps.length > 0
    && !allActionStepsCompleted(actionSteps.map((s) => s.id));

  useEffect(() => {
    setCurrentVideoIndex(initialVideoIndex);
    setShowMobileSidebar(false);
    setVideoError(false);
    setIsPlaying(false);
  }, [initialVideoIndex, videos.length]);

  // Resume: seed the counter from whatever was last written for this lesson so
  // a learner who comes back doesn't restart from zero (and doesn't overwrite
  // their stored watch time with a smaller number). Seeded once per lesson,
  // and only after the progress rows have actually loaded.
  const seededVideoIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentVideoId || progressLoading) return;
    if (seededVideoIdRef.current === currentVideoId) return;
    seededVideoIdRef.current = currentVideoId;
    setWatchTime(currentProgress?.watch_time_seconds ?? 0);
  }, [currentVideoId, currentProgress, progressLoading]);

  // Foreground/background tracking for the iframe fallback above.
  useEffect(() => {
    const onVisibilityChange = () => setIsTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Scroll mini-nav to keep current item visible
  useEffect(() => {
    if (miniNavRef.current) {
      const activeEl = miniNavRef.current.querySelector('[data-active="true"]');
      activeEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [currentVideoIndex]);

  // Held in a ref so the ticker below doesn't get torn down and restarted every
  // time the progress cache refreshes (which changes updateWatchTime's identity).
  const updateWatchTimeRef = useRef(updateWatchTime);
  useEffect(() => {
    updateWatchTimeRef.current = updateWatchTime;
  }, [updateWatchTime]);

  // Track watch time.
  //
  // mp4 lessons count only while the element reports it is playing. Embedded
  // providers (YouTube/Loom/Vimeo) give us no cross-origin playback events, so
  // rather than faking a "playing" flag we count the time the lesson is open in
  // a foregrounded tab. Backgrounding the tab stops the counter.
  const isCounting = hasNativePlaybackEvents ? isPlaying : isTabVisible;
  useEffect(() => {
    const activeVideo = videos[safeVideoIndex];
    if (!isCounting || !activeVideo) return;

    const interval = setInterval(() => {
      setWatchTime(prev => {
        const newTime = prev + 1;
        const percentage = activeVideo.duration ? Math.min((newTime / activeVideo.duration) * 100, 100) : 0;
        if (newTime % 10 === 0) updateWatchTimeRef.current(activeVideo.id, newTime, percentage);
        return newTime;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isCounting, safeVideoIndex, videos]);

  const handleToggleStickyComplete = useCallback(async () => {
    const activeVideo = videos[safeVideoIndex];
    if (activeVideo?.id) {
      await handleToggleComplete(activeVideo.id, !!currentProgress?.completed);
    }
  }, [videos, safeVideoIndex, currentProgress, handleToggleComplete]);

  const navigateVideo = useCallback((direction: 'prev' | 'next') => {
    let targetIndex = safeVideoIndex;
    if (direction === 'prev' && safeVideoIndex > 0) targetIndex = safeVideoIndex - 1;
    else if (direction === 'next' && safeVideoIndex < videos.length - 1) targetIndex = safeVideoIndex + 1;
    else return;

    const targetVideo = videos[targetIndex];
    if (targetVideo) {
      const videoSlug = getVideoSlug(targetVideo.title);
      if (moduleType === 'cmfas' && moduleId) {
        navigate(`/cmfas/module/${moduleId}/video/${videoSlug}`);
      } else if (productSlugOrId) {
        navigate(`/product/${productSlugOrId}/video/${videoSlug}`);
      }
    }
  }, [safeVideoIndex, videos, moduleType, moduleId, productSlugOrId, navigate]);

  const sidebarContent = (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Course Videos</CardTitle>
          <Button variant="ghost" size="icon" className="h-7 w-7 -mr-1 lg:hidden" onClick={() => setShowMobileSidebar(false)}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-2">
          <VideosByCategory
            videos={videos}
            onVideoSelect={(index) => {
              setCurrentVideoIndex(index);
              setIsPlaying(false);
              setVideoError(false);
              setShowMobileSidebar(false);
              setShouldAutoplay(true);
              const targetVideo = videos[index];
              if (targetVideo) {
                const videoSlug = getVideoSlug(targetVideo.title);
                if (moduleType === 'cmfas' && moduleId) {
                  navigate(`/cmfas/module/${moduleId}/video/${videoSlug}`, { replace: true });
                } else if (productSlugOrId) {
                  navigate(`/product/${productSlugOrId}/video/${videoSlug}`, { replace: true });
                }
              }
            }}
            getVideoProgress={getVideoProgress}
            onToggleComplete={handleToggleComplete}
            currentVideoId={currentVideo?.id}
            moduleId={moduleId}
            moduleType={moduleType}
          />
        </CardContent>
      </Card>

      {/* Transcript */}
      <Collapsible defaultOpen={false}>
        <Card>
          <CollapsibleTrigger className="w-full">
            <CardHeader className="pb-3 cursor-pointer hover:bg-muted/50 transition-colors">
              <CardTitle className="text-base flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Transcript
                </div>
                <ChevronDown className="h-4 w-4 transition-transform duration-200 [[data-state=open]_&]:rotate-180" />
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="pt-0">
              {currentVideo?.transcript ? (
                <div className="max-h-[400px] overflow-y-auto">
                  <p className="whitespace-pre-wrap text-muted-foreground text-sm leading-relaxed">{cleanTranscript(currentVideo.transcript)}</p>
                </div>
              ) : (
                <div className="text-center py-4 text-muted-foreground">
                  <p className="text-sm">No transcript available for this video.</p>
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Resources */}
      {(currentVideo?.useful_links?.length > 0 || currentVideo?.attachments?.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resources</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {currentVideo?.useful_links?.map((link, index) => (
              <div key={`link-${index}`} className="flex items-center gap-2">
                <Link2 className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline truncate">{link.name}</a>
              </div>
            ))}
            {currentVideo?.attachments?.map((attachment) => (
              <div key={`file-${attachment.id}`} className="flex items-center gap-2">
                {(attachment.file_type || '').toLowerCase() === 'pdf' ? (
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-destructive/10 text-destructive text-xs font-bold flex-shrink-0">PDF</span>
                ) : (
                  <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                )}
                <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline truncate">{attachment.name}</a>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );

  return (
    <div ref={viewRef} className="fixed inset-0 bg-background z-50 overflow-auto">
      <div className="min-h-screen">

        {/* ── Sticky Header ── */}
        <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3">
            <div className="flex items-center gap-2">

              {/* Back */}
              <Button variant="ghost" size="icon" onClick={onClose} className="flex-shrink-0 h-9 w-9" aria-label="Go back">
                <ChevronLeft className="h-5 w-5" />
              </Button>

              {/* Title + progress */}
              <div className="min-w-0 flex-1">
                <h1 className="text-sm sm:text-base font-medium truncate leading-tight">
                  {currentVideo?.title || 'Training Course'}
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <Progress value={courseProgress} className="flex-1 h-1.5 max-w-28 sm:max-w-40" />
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {currentVideoIndex + 1}/{videos.length}
                  </span>
                </div>
              </div>

              {/* Right controls */}
              <div className="flex items-center gap-1 flex-shrink-0">
                {/* Admin edit */}
                {isAdmin && productSlugOrId && (
                  <Button variant="outline" size="sm" className="h-8 px-2 sm:px-3" onClick={() => navigate(`/product/${productSlugOrId}/manage-videos`)}>
                    <SquarePen className="h-4 w-4" />
                    <span className="hidden sm:inline ml-1.5">Edit</span>
                  </Button>
                )}

                {/* Course list toggle — below lg */}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2 lg:hidden"
                  onClick={() => setShowMobileSidebar(true)}
                  aria-label="Show course videos"
                >
                  <List className="h-4 w-4" />
                </Button>

                {/* Prev / Next — desktop only in header; mobile gets bottom bar */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 hidden sm:flex"
                  onClick={() => navigateVideo('prev')}
                  disabled={currentVideoIndex === 0}
                  aria-label="Previous video"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  className="h-8 px-2 sm:px-3 hidden sm:flex"
                  onClick={() => navigateVideo('next')}
                  disabled={currentVideoIndex === videos.length - 1}
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="h-4 w-4 sm:ml-1" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Main content ── */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-8 pb-28 sm:pb-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-8">

            {/* Video + mini-nav column */}
            <div className="lg:col-span-2 space-y-4 sm:space-y-6 order-1 lg:order-2">

              {/* Content area — switches based on item type */}
              {/* A quiz item is routed by its `type`, not by whether
                  `quiz_config` happens to be truthy — the editor's default
                  `{ questions: [] }` is truthy but unusable, so InlineQuiz owns
                  the "no questions authored yet" state. */}
              {currentVideo?.type === 'quiz' ? (
                <Suspense fallback={<Card><CardContent className="p-8 text-center text-muted-foreground">Loading quiz...</CardContent></Card>}>
                  <InlineQuiz
                    title={currentVideo.title}
                    description={currentVideo.description}
                    quizConfig={currentVideo.quiz_config ?? { questions: [] }}
                    onComplete={handleQuizComplete}
                  />
                </Suspense>
              ) : currentVideo?.type === 'assignment' && currentVideo.assignment_config ? (
                <Suspense fallback={<Card><CardContent className="p-8 text-center text-muted-foreground">Loading assignment...</CardContent></Card>}>
                  <InlineAssignment
                    title={currentVideo.title}
                    description={currentVideo.description}
                    assignmentConfig={currentVideo.assignment_config}
                    productId={productId}
                    itemId={currentVideo.id}
                    onComplete={handleItemComplete}
                  />
                </Suspense>
              ) : (
              <>
              {/* Action steps — pinned at the top so the learner can't skim
                  past the real required actions. Only rendered for CMFAS
                  lessons that have action_steps authored. */}
              {moduleType === 'cmfas' && currentVideo && actionSteps.length > 0 && (
                <LessonActionStepsPanel
                  steps={actionSteps}
                  productId={productId}
                  videoId={currentVideo.id}
                />
              )}
              {/* Video player — primary lesson URL; markdown duplicates same clip are collapsed to a note */}
              {videoInfo && (
                <Card>
                  <CardHeader className="py-3 px-4 sm:py-4 sm:px-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                      <CardTitle className="flex items-start sm:items-center gap-2 flex-wrap text-sm sm:text-base leading-snug">
                        <span className="break-words">{currentVideo?.title}</span>
                        {currentProgress?.completed && (
                          <Badge variant="secondary" className="text-xs flex-shrink-0">
                            <Check className="h-3 w-3 mr-1" />
                            Completed
                          </Badge>
                        )}
                      </CardTitle>
                    </div>
                    {currentVideo?.description && (
                      <p className="text-muted-foreground text-sm mt-1">{currentVideo.description}</p>
                    )}
                  </CardHeader>
                  <CardContent className="px-0 pb-0 sm:px-6 sm:pb-6">
                    <div className="relative bg-muted sm:rounded-lg aspect-video">
                      {videoError ? (
                        <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground gap-2 p-4">
                          <Play className="h-10 w-10 opacity-40" />
                          <p className="text-sm font-medium">Video not available</p>
                          <p className="text-xs text-center max-w-sm">This video hasn't been uploaded yet. Please check back later or contact your training coordinator.</p>
                        </div>
                      ) : videoInfo.type === 'mp4' ? (
                        <video
                          src={videoInfo.embedUrl}
                          title={currentVideo?.title}
                          className="w-full h-full"
                          controls
                          controlsList="nodownload"
                          preload="metadata"
                          playsInline
                          autoPlay={shouldAutoplay}
                          onPlay={() => setIsPlaying(true)}
                          onPause={() => setIsPlaying(false)}
                          onEnded={() => setIsPlaying(false)}
                          onError={() => { setVideoError(true); setIsPlaying(false); }}
                        />
                      ) : (
                        <iframe
                          ref={iframeRef}
                          key={videoInfo.embedUrl}
                          src={shouldAutoplay ? `${videoInfo.embedUrl}${videoInfo.embedUrl.includes('?') ? '&' : '?'}autoplay=1` : videoInfo.embedUrl}
                          title={currentVideo?.title}
                          className="w-full h-full absolute inset-0"
                          allowFullScreen
                          // @ts-ignore — legacy attributes needed for Safari/Firefox fullscreen
                          webkitallowfullscreen="true"
                          mozallowfullscreen="true"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                          style={{ border: 0 }}
                          // No playback events cross this boundary — the ticker
                          // uses tab visibility for embeds (see isCounting).
                          onLoad={() => setShouldAutoplay(false)}
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* ── Mobile mini video nav strip ── */}
              {videos.length > 1 && (
                <div className="lg:hidden">
                  <div
                    ref={miniNavRef}
                    className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide snap-x snap-mandatory"
                    style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                  >
                    {videos.map((video, idx) => {
                      const vProgress = getVideoProgress(video.id);
                      const isDone = !!vProgress?.completed;
                      const isCurrent = idx === currentVideoIndex;
                      const slug = getVideoSlug(video.title);
                      return (
                        <button
                          key={video.id}
                          data-active={isCurrent}
                          onClick={() => {
                            if (moduleType === 'cmfas' && moduleId) {
                              navigate(`/cmfas/module/${moduleId}/video/${slug}`);
                            } else if (productSlugOrId) {
                              navigate(`/product/${productSlugOrId}/video/${slug}`);
                            }
                          }}
                          className={`snap-start flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-all max-w-[160px] ${
                            isCurrent
                              ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                              : isDone
                              ? 'bg-primary/10 border-primary/30 text-primary'
                              : 'bg-background border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
                          }`}
                        >
                          {isDone && !isCurrent ? (
                            <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />
                          ) : (
                            <span className="flex-shrink-0 w-4 text-center tabular-nums opacity-60">{idx + 1}</span>
                          )}
                          <span className="truncate">{video.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Rich content — embed video links UNLESS they match the standalone player's URL */}
              {currentVideo?.rich_content?.trim() ? (
                <Card>
                  <CardContent className="p-4 sm:p-6">
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                      <Suspense
                        fallback={
                          <div className="space-y-3">
                            <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                            <div className="h-4 w-full animate-pulse rounded bg-muted/70" />
                            <div className="h-4 w-5/6 animate-pulse rounded bg-muted/70" />
                          </div>
                        }
                      >
                        <LessonRichMarkdown
                          content={currentVideo.rich_content}
                          dedupHeroUrl={currentVideo?.url || undefined}
                          shouldAutoplay={shouldAutoplay}
                        />
                      </Suspense>
                    </div>
                  </CardContent>
                </Card>
              ) : !videoInfo && !currentVideo?.description?.trim() ? (
                <Card>
                  <CardContent className="p-8 sm:p-12 flex flex-col items-center justify-center text-center gap-3">
                    <div className="rounded-full bg-muted p-4">
                      <Play className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="font-semibold text-foreground">Content coming soon</h3>
                    <p className="text-sm text-muted-foreground max-w-xs">
                      This lesson hasn't been set up yet. Check back later or contact your training coordinator.
                    </p>
                  </CardContent>
                </Card>
              ) : null}
              </>
              )}
            </div>

            {/* Desktop Sidebar */}
            <div className="hidden lg:block space-y-6 order-2 lg:order-1">
              {sidebarContent}
            </div>
          </div>
        </div>

        {/* ── Mobile/Tablet Sidebar Drawer ── */}
        {showMobileSidebar && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowMobileSidebar(false)} />
            <div className="relative ml-auto w-[85vw] max-w-sm h-full bg-background overflow-y-auto shadow-2xl">
              <div className="p-4 pb-24">
                {sidebarContent}
              </div>
            </div>
          </div>
        )}

        {/* ── Bottom bar: Mark Complete + Next Lesson ── */}
        <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-t z-40 p-3 sm:p-4">
          <div className="max-w-7xl mx-auto flex items-center gap-2">

            {/* Prev — mobile only */}
            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 flex-shrink-0 sm:hidden"
              onClick={() => navigateVideo('prev')}
              disabled={currentVideoIndex === 0}
              aria-label="Previous video"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>

            {/* Mark complete / Completed indicator. For CMFAS lessons with
                action steps, we block Mark Complete until every step is
                ticked — admins bypass via `actionStepsBlockComplete`. */}
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className={`inline-flex ${currentProgress?.completed && currentVideoIndex < videos.length - 1 ? 'flex-shrink-0' : 'flex-1 max-w-md mx-auto'}`}
                  >
                    <Button
                      className="h-11 w-full"
                      onClick={handleToggleStickyComplete}
                      variant={currentProgress?.completed ? 'secondary' : 'default'}
                      disabled={isTogglingComplete || (actionStepsBlockComplete && !currentProgress?.completed)}
                      aria-disabled={isTogglingComplete || (actionStepsBlockComplete && !currentProgress?.completed)}
                    >
                      {currentProgress?.completed ? (
                        <>
                          <CheckCircle2 className="h-5 w-5 mr-2" />
                          <span>Completed</span>
                        </>
                      ) : (
                        <>
                          <Circle className="h-5 w-5 mr-2" />
                          <span>Mark Complete</span>
                        </>
                      )}
                    </Button>
                  </span>
                </TooltipTrigger>
                {actionStepsBlockComplete && !currentProgress?.completed && (
                  <TooltipContent side="top">
                    <p className="text-xs">Tick each action step to finish this lesson. You're almost there.</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>

            {/* Next Lesson — prominent, shown when current is completed and there's a next */}
            {currentProgress?.completed && currentVideoIndex < videos.length - 1 && (
              <Button
                className="flex-1 h-11"
                onClick={() => navigateVideo('next')}
              >
                <span className="truncate">Next: {videos[safeVideoIndex + 1]?.title}</span>
                <ChevronRight className="h-5 w-5 ml-1 flex-shrink-0" />
              </Button>
            )}

            {/* Next icon — mobile only, when NOT showing the prominent next button */}
            {!(currentProgress?.completed && currentVideoIndex < videos.length - 1) && (
              <Button
                variant="default"
                size="icon"
                className="h-11 w-11 flex-shrink-0 sm:hidden"
                onClick={() => navigateVideo('next')}
                disabled={currentVideoIndex === videos.length - 1}
                aria-label="Next video"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            )}

          </div>
        </div>

      </div>
    </div>
  );
});
