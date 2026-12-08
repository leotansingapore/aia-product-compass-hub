# Change my topics without leaving the feed

Status: have

Phase: 1 (A feed worth opening)

Area: Topics

## What the reference does

- TidBit drops a topic with a swipe left: https://apps.apple.com/py/app/tidbit-short-form-learning/id6747410369
- Lukoff et al. (CHI 2021, 120 YouTube users plus 13 co-design sessions): autoplay and recommendations lower the sense of agency, search and playlists support it: https://arxiv.org/abs/2101.11778
- Design rule 6: the learner picks topics at entry, zero decisions inside the feed, and the topic picker one tap away.
- Deepstash's feed "can start repeating the same themes" if you follow one or two categories: https://nibble-app.com/blog/deepstash-review (competitor).

## What the academy has today

- An icon button labelled "Change topics" (sliders icon) in the top bar over the feed in `src/pages/ScrollPage.tsx` reopens `TopicPicker` with the current picks. The empty-feed state also shows a "Change topics" button.
- Applying new picks rebuilds the feed once (`applyTopics`) and updates the `?topics=` URL.

## What to build

1. Check the return trip. `ScrollPage.tsx` renders the picker instead of the feed (`if (topics.length === 0 || picking)` returns early), so the scroll container remounts on close and may start at the first card. If it does, render `TopicPicker` as an overlay over the mounted feed so the position survives.
2. Keep the button in the top bar when the feed gains more controls; it must stay one tap away.

## Done when

- From any card, one tap opens the picker with the current topics already selected.
- Closing the picker without changes returns to the same card.
