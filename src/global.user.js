// ==UserScript==
// @name        global
// @version     latest
// @author      cubxx
// @match       *://*/*
// @icon        data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" fill="%230bf" viewBox="0 0 1 1"><rect width="1" height="1"/></svg>
// @grant       none
// ==/UserScript==

/** Features */
(function () {
  'use strict';
  const { log, ui, tool } = tm;
  const { div } = van.tags;

  const FnPanel = (tm['FnPanel'] = vanX.noreactive(
    div({
      style: 'max-width:70dvw; display:flex; gap:18px; flex-wrap:wrap;',
    }),
  ));

  /** @type {[when: (e: KeyboardEvent) => boolean, then: () => void][]} */
  const listeners = [
    [
      (e) => e.ctrlKey && e.key === 'c',
      function copyText() {
        if (!navigator.clipboard) tool.throw('not support navigator.clipboard');
        const text = getSelection()?.toString();
        if (!text) return;
        navigator.clipboard.writeText(text).then(
          () => log.info('copy success'),
          (err) => log.error('copy failed', err),
        );
      },
    ],
    [(e) => e.ctrlKey && e.key === '`', () => ui.dialog({ content: FnPanel })],
  ];
  document.addEventListener(
    'keydown',
    (e) => {
      for (const [cond, fn] of listeners)
        if (cond(e)) return (e.stopImmediatePropagation(), fn());
    },
    true,
  );
})();

/** Auto skip */
(function () {
  'use strict';
  /**
   * @type {Record<
   *   string,
   *   ((sp: URLSearchParams) => string | null) | null
   * >}
   */
  const arr = {
    'link.zhihu.com': null,
    'link.csdn.net': null,
    'link.juejin.cn': null,
    'c.pc.qq.com': (sp) => {
      const url = sp.get('url') || sp.get('pfurl');
      return url && (url.includes('://') ? url : 'https://' + url);
    },
    'gitee.com/link': null,
    'www.jianshu.com/go-wild': (sp) => sp.get('url'),
    'docs.qq.com/scenario/link.html': (sp) => sp.get('url'),
    'afdian.com/link': null,
    'mail.qq.com/cgi-bin/readtemplate': (sp) => sp.get('gourl'),
    'weixin110.qq.com/cgi-bin/mmspamsupport-bin/newredirectconfirmcgi': () =>
      tm.$('p')?.textContent ?? '/',
    'www.google.com/url': (sp) => sp.get('q'),
  };
  for (let path in arr) {
    if (location.href.includes(path)) {
      const sp = new URL(document.URL).searchParams;
      const target = arr[path]?.(sp) ?? sp.get('target');
      if (target) location.href = target;
      else return tm.log("can't skip this url");
    }
  }
})();

/** Clear AI history */
(function () {
  'use strict';
  const { log, tool, $, ui } = tm;

  /** @satisfies {Record<string, () => Promise<any>>} */
  const hostTasks = {
    async 'chatgpt.com'() {
      const authorization =
        'Bearer ' +
        (await (await fetch('/api/auth/session')).json()).accessToken;
      const res = await (
        await fetch('/backend-api/conversations', {
          method: 'PATCH',
          headers: { authorization, 'content-type': 'application/json' },
          body: '{"is_visible":false}',
        })
      ).json();
      if (!res.success) tool.throw('response error');
    },
    async 'claude.ai'() {
      const org_id = (await cookieStore.get('lastActiveOrg'))?.value;
      if (!org_id) tool.throw('not found: org_id');
      const chats = (
        await (
          await fetch(
            `/api/organizations/${org_id}/chat_conversations_v2?` +
              new URLSearchParams({
                limit: '100',
                offset: '0',
                archived: 'false',
                consistency: 'eventual',
              }),
          )
        ).json()
      ).data.filter((e) => !e.is_starred);
      if (chats.length == 0) return;
      const res = await (
        await fetch(
          `/api/organizations/${org_id}/chat_conversations/delete_many`,
          {
            method: 'post',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              conversation_uuids: chats.map((e) => e.uuid),
            }),
          },
        )
      ).json();
      if (res.failed.length)
        tool.throw(`there are ${res.failed.length} failed`);
    },
    async 'chat.deepseek.com'() {
      const authorization =
        'Bearer ' + JSON.parse(localStorage.getItem('userToken') ?? '').value;
      const { code } = await (
        await fetch('/api/v0/chat_session/delete_all', {
          method: 'post',
          headers: { authorization, 'content-type': 'application/json' },
        })
      ).json();
      if (code !== 0) tool.throw('request failed');
    },
    async 'www.kimi.com'() {
      const authorization = 'Bearer ' + localStorage.getItem('access_token');
      const { chats } = await (
        await fetch('/apiv2/kimi.chat.v1.ChatService/ListChats', {
          method: 'post',
          headers: { authorization, 'content-type': 'application/json' },
          body: JSON.stringify({ page_size: 1e3 }),
        })
      ).json();
      await Promise.all(
        chats.map(async ({ id }) =>
          (
            await fetch('/apiv2/kimi.chat.v1.ChatService/DeleteChat', {
              method: 'post',
              headers: { authorization, 'content-type': 'application/json' },
              body: `{"chat_id":"${id}"}`,
            })
          ).json(),
        ),
      );
    },
    async 'chatglm.cn'() {
      // const token = (await cookieStore.get('chatglm_token'))?.value;
      // if (!token) throw Error('token not found');
      // const nonce = crypto.randomUUID().replaceAll('-', '');
      // const headers = {
      //   authorization: 'Bearer ' + decodeURIComponent(token),
      //   'content-type': 'application/json',
      //   'x-device-id': '807284d3c87f45a6b4ab08bb855c1892',
      //   'x-app-platform': 'pc',
      //   'x-app-version': '0.0.1',
      //   'x-timestamp': '' + Date.now(),
      //   'x-nonce': nonce,
      //   'x-sign': crypto.subtle,
      // };
      // const {
      //   result: { conversation_list },
      // } = await (
      //   await fetch('/chatglm/mainchat-api/conversation/recent_list', {
      //     method: 'POST',
      //     headers,
      //     body: JSON.stringify({ page: 1, page_size: 1e4 }),
      //   })
      // ).json();
      // if (conversation_list.length === 0) return;
      // const res_data = await (
      //   await fetch('/chatglm/mainchat-api/conversation/bulk_delete', {
      //     method: 'POST',
      //     headers,
      //     body: JSON.stringify({
      //       conversation_ids: conversation_list.map((e) => e.conversation_id),
      //     }),
      //   })
      // ).json();
      // if (res_data.status !== 0) throw Error(res_data.message);

      (await $.wait('.history-operate-content .checkbox-group')).click();
      (await $.wait('.history-operate-content .btn.delete')).click();
      (await $.wait('.sure')).click();
    },
    async 'grok.com'() {
      await (
        await fetch(`/rest/app-chat/conversations`, { method: 'DELETE' })
      ).json();
    },
    async 'www.perplexity.ai'() {
      const pplx =
        (await cookieStore.get('__Host-pplx-last-active-account'))?.value ?? '';
      const {
        data: {
          viewer: {
            recentGroup: {
              items: { edges },
            },
          },
        },
      } = await (
        await fetch('/api/graphql', {
          method: 'post',
          headers: {
            'content-type': 'application/json',
            'x-pplx-account': pplx,
          },
          body: JSON.stringify({
            operationName: 'LibraryItemsRelayQuery',
            variables: {
              sortOrder: 'NEWEST',
              itemTypes: ['THREAD'],
              excludedSources: ['MCP'],
              includeSearchPreview: false,
              includePins: false,
              includeFirstMessagePreview: false,
            },
            extensions: {
              persistedQuery: {
                version: 1,
                sha256Hash:
                  '8494b32ea4c813b353e674c2781c82bda9f6b6473df887e1170f42da3f6ae9e0',
              },
            },
          }),
        })
      ).json();
      await (
        await fetch('/rest/thread', {
          method: 'delete',
          headers: {
            'content-type': 'application/json',
            'x-pplx-account': pplx,
          },
          body: JSON.stringify({
            context_uuids: edges.map((e) => e.node.object.contextUUID),
            read_write_token: '',
          }),
        })
      ).json();
    },
  };

  // inject tm function
  const clearKey = 'clear_ai_history';
  tm.router(
    'clear ai history',
    tool.mapValues(hostTasks, (task) => () => {
      tm[clearKey] = () =>
        task().then(
          (e) => log.info('clear AI history success', e),
          (e) => log.error('clear AI history failed', e),
        );
      if (location.hash.slice(1) === clearKey) tm[clearKey]();
    }),
  );

  const { select, option } = van.tags;
  const btn = select(
    {
      title: 'Clear AI History',
      style: 'background:cadetblue',
      oncontextmenu: (e) => (e.preventDefault(), tm[clearKey]()),
      onchange(e) {
        open('https://' + e.target.value + '#' + clearKey);
        btn.value = location.host;
        ui.dialog({ open: false });
      },
    },
    tool.map(hostTasks, (_, host) =>
      option({ text: host.split('.').at(-2) ?? host, value: host }),
    ),
  );
  btn.value = location.host;
  van.add(tm['FnPanel'], btn);
})();

/** Media Recorder */
(() => {
  'use strict';
  const { $$, tool, log, ui } = tm;
  const { select, option, a } = van.tags;

  /** @type {string | null} */
  let default_filename = null,
    /** @type {HTMLMediaElement[]} */
    media_els = [],
    cleanup = () => {};

  const record = /** @param {HTMLMediaElement} media_el */ async (media_el) => {
    const ctrl = new AbortController();
    /** @type {MediaRecorder} */
    let recorder;

    cleanup();
    cleanup = () => {
      ctrl.abort();
      if (recorder) if (recorder.state != 'inactive') recorder.stop();
    };

    if (
      !media_el.currentSrc.startsWith('blob:') &&
      media_el.crossOrigin !== 'anonymous'
    ) {
      media_el.crossOrigin = 'anonymous';
      await new Promise((resolve, reject) => {
        media_el.addEventListener('loadeddata', resolve, {
          signal: ctrl.signal,
        });
        media_el.addEventListener('error', reject, { signal: ctrl.signal });
        media_el.load();
      });
      if (ctrl.signal.aborted) return;
    }

    const stream = (media_el.captureStream ?? media_el.mozCaptureStream).call(
      media_el,
    );
    const chunks = /** @type {Blob[]} */ ([]);
    recorder = new MediaRecorder(stream);

    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      ctrl.abort();
      if (chunks.length == 0) return;
      const filename = prompt(
        'filename',
        default_filename ?? 'record-' + Date.now(),
      );
      if (filename == null) return;
      const url = URL.createObjectURL(new Blob(chunks));
      const link = a({ href: url, download: (default_filename = filename) });
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    };

    media_el.addEventListener(
      'play',
      () => {
        log('record start');
        try {
          recorder.start();
        } catch (err) {
          log.error('record error', err);
        }
      },
      { signal: ctrl.signal },
    );
    media_el.addEventListener(
      'pause',
      () => {
        log('record stop');
        recorder.stop();
      },
      { signal: ctrl.signal },
    );
  };
  const btn = select({
    title: 'Recorder',
    style: 'background:seagreen',
    // update media elements
    oncontextmenu(e) {
      e.preventDefault();
      media_els = $$('video,audio');
      btn.replaceChildren(
        ...media_els.map((e, i) =>
          option({ value: i }, e.tagName + ' ' + e.currentSrc),
        ),
      );
      btn.value = media_els.length == 1 ? '0' : '';
    },
    onclick() {
      if (!btn.value) return;
      const media_el = media_els[/** @type {`${number}`} */ (btn.value)];
      if (media_el == null)
        return tool.throw('media index error: ' + btn.value);
      record(media_el);
      ui.dialog({ open: false });
    },
    onchange() {
      if (!btn.value) return;
      const media_el = media_els[/** @type {`${number}`} */ (btn.value)];
      if (media_el == null)
        return tool.throw('media index error: ' + btn.value);
      record(media_el);
      ui.dialog({ open: false });
      btn.value = '';
    },
  });

  van.add(tm['FnPanel'], btn);
})();

/** Translate */
() => {
  'use strict';
  const { log, ui } = tm;

  /** @typedef {{ text: string; x: number; y: number }} Selection */
  const translate = /** @param {string} text */ (text) => {
    const q = encodeURIComponent(text);

    // audio
    fetch(
      tm.proxy +
        `https://translate.google.com/translate_tts?ie=UTF-8&q=${q}&tl=en&client=tw-ob`,
      { method: 'post' },
    )
      .then((res) => res.blob())
      .then(
        async (blob) => {
          const url = URL.createObjectURL(blob);
          await new Audio(url).play();
          URL.revokeObjectURL(url);
        },
        (err) => log.error('Google TTS Error', err),
      );
    // translate
    fetch(
      tm.proxy +
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&dt=bd&q=${q}`,
      { method: 'post' },
    )
      .then((res) => res.json())
      .then(
        (data) => {
          const trans =
            data[0].reduce((acc, [trans]) => acc + trans + '\n', '') +
            (data[1]?.reduce(
              (acc, [part, words]) => `${acc}${part}. ${words.join(', ')}\n`,
              '',
            ) ?? '');
          ui.tooltip({ text: trans });
        },
        (err) => log.error('Google Translator Error', err),
      );
  };
  // trigger
  /** @type {Selection | null} */
  let selected;
  const btn = van.tags.button(
    {
      onclick() {
        const text = /** @type {string} */ (btn.dataset['orig']);
        log.debug('selected', text);
        translate(text);
      },
    },
    '译',
  );
  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection();
    if (sel?.isCollapsed !== false) return;
    const text = sel.toString().trim();
    if (!text) return;
    const rects = sel.getRangeAt(0).getClientRects();
    const rect = /** @type {DOMRect} */ (rects[rects.length - 1]);
    selected = {
      text,
      x: rect.right,
      y: rect.bottom,
    };
  });
  document.addEventListener('mouseup', (e) => {
    if (!selected || e.button !== 0) return;
    ui.tooltip({ ...selected, text: vanX.noreactive(btn) });
    btn.dataset['orig'] = selected.text;
    selected = null;
  });
};

/** Route */
(() => {
  'use strict';
  if (self != top) return;
  const { $, $$, log, tool, hack } = tm;

  tm.router('global', {
    'www.zhihu.com': {
      ''() {
        van.add(
          tm['FnPanel'],
          van.tags.button({
            textContent: 'Clear Inbox',
            onclick: async () => {
              const { data } = await fetch('/api/v4/inbox').then((e) =>
                e.json(),
              );
              await Promise.allSettled(
                data.map(({ participant: { id } }) =>
                  fetch(`https://www.zhihu.com/api/v4/chat?sender_id=${id}`, {
                    method: 'delete',
                  }).then((e) => e.json()),
                ),
              );
            },
          }),
        );
      },
    },

    'www.acgbox.link'() {
      $$('a.card').map((e) => {
        e.href = e.dataset['url'] ?? '';
      });
    },

    'nature.com'() {
      ['c-hero__link', 'c-card__link', 'u-faux-block-link'].map((c) =>
        $$(`a.${c}`).map((e) => {
          e.classList.remove(c);
          e.classList.add('u-link-inherit');
        }),
      );
    },

    'github.com'() {
      van.add(
        tm['FnPanel'],
        van.tags.button({
          textContent: 'Page',
          onclick() {
            const matches = location.pathname.split('/');
            if (matches.length != 3) return;
            window.open(`https://${matches[1]}.github.io/${matches[2]}`);
          },
        }),
      );
    },

    'www.youtube.com': {
      async watch() {
        // shortcut
        /** @type {Record<string, number>} */
        const speeds = { '!': 1, '@': 2 };
        document.addEventListener('keydown', async (e) => {
          if (!e.shiftKey) return;
          const speed = speeds[e.key];
          if (speed) (await $.wait('video')).playbackRate = speed;
        });

        // change cover
        const cover = await $.wait('div.ytp-cued-thumbnail-overlay-image');
        cover.style.background =
          cover.style.backgroundImage + ' top / contain no-repeat';

        // more height
        const changeHeight = () => {
          const subtitleSize = $(
            'span.ytp-caption-segment',
          )?.style.fontSize.slice(0, -2);
          if (!subtitleSize) return; // don't change height if no subtitle
          const extraHeight = +subtitleSize * 3.5;
          const container = $('ytd-watch-flexy div#player-container-inner');
          if (!container) return tool.throw('player container not found');
          container.style.paddingTop = `calc(var(--ytd-watch-flexy-height-ratio)/var(--ytd-watch-flexy-width-ratio)*100% + ${extraHeight}px)`;
        };
        const caption_el = $('div.ytp-caption-window-container');
        if (caption_el)
          $.observe(caption_el, changeHeight, { childList: true });

        // auto subtitles
        const btn = await $.wait('button.ytp-subtitles-button');
        btn.ariaPressed === 'false' && btn.click();

        // dual subtitles
        const opts = { lang: 'zh-Hans', min: 30 };
        const pure = (text) => text.trim().replaceAll('\n', ' ');
        hack.onXHR(void 0, (_, orig_xhr) => {
          if (location.pathname !== '/watch') return;
          const url = orig_xhr.responseURL;
          if (
            !url.includes('/api/timedtext') ||
            url.includes('&tlang') ||
            url.includes('&lang=' + opts.lang) ||
            !orig_xhr.responseText
          )
            return;

          if (orig_xhr.status !== 200)
            tool.throw(
              `failed to fetch orig subtitle: ${orig_xhr.status} ${orig_xhr.statusText}`,
            );
          const orig_sub = JSON.parse(orig_xhr.responseText);
          if (!orig_sub) return;
          if (orig_sub.events == null)
            tool.throw('subtitle response invalid', orig_sub);

          const trans_xhr = new XMLHttpRequest();
          trans_xhr.open('GET', url + `&tlang=` + opts.lang, false);
          trans_xhr.send();
          if (trans_xhr.status !== 200)
            tool.throw(
              `failed to fetch trans subtitle: ${trans_xhr.status} ${trans_xhr.statusText}`,
            );
          const trans_sub = JSON.parse(trans_xhr.responseText);

          // Modify original subtitles to include translated subtitles
          const isAutoGeneratedSub = orig_sub.events.some(
            (e) => e.segs && e.segs.length > 1,
          );
          if (!isAutoGeneratedSub) {
            for (let i = 0, len = orig_sub.events.length; i < len; i++) {
              const orig = orig_sub.events[i];
              if (!orig.segs) continue;
              const trans = trans_sub.events[i];
              orig.segs[0].utf8 =
                pure(orig.segs[0].utf8) + '\n' + pure(trans.segs[0].utf8);
            }
          } else {
            const originalEvents = orig_sub.events;
            const translatedEvents = trans_sub.events.filter(
              (trans) => !trans.aAppend && trans.segs,
            );
            const resultEvents = [];
            for (
              let i = 0, j = 0, tmpLine = '', len = originalEvents.length;
              i < len;
              i++
            ) {
              const orig = originalEvents[i];
              if (orig.aAppend || !orig.segs) continue;

              const origLine = orig.segs.reduce(
                (acc, seg) => acc + seg.utf8,
                tmpLine,
              );
              if (origLine.length < opts.min) {
                tmpLine = origLine + ' ';
                continue;
              }
              tmpLine = '';

              const st = orig.tStartMs,
                et =
                  i + 1 < len
                    ? originalEvents[i + 1].tStartMs
                    : st + orig.dDurationMs;

              const insidedTranslatedEvents = translatedEvents.filter(
                ({ tStartMs }) => st <= tStartMs && tStartMs < et,
              );
              const transLine = insidedTranslatedEvents.reduce(
                (acc, trans) =>
                  acc +
                  trans.segs.reduce((acc, seg) => acc + seg.utf8, '') +
                  '',
                '',
              );

              orig.segs = [{ utf8: pure(origLine) + '\n' + pure(transLine) }];
              delete orig.wWinId;
              resultEvents[j++] = orig;
            }
            // like provided subtitle
            orig_sub.wsWinStyles.length = 1;
            orig_sub.wpWinPositions.length = 1;
            orig_sub.events = resultEvents;
          }

          log.info('modify subtitle');
          return JSON.stringify(orig_sub);
        });
      },
    },

    async 'grok.com'() {
      tm.onRouteChange(async () => {
        (await $.wait('main > div:last-child')).style.setProperty(
          '--content-max-width',
          '90%',
        );
        log.info('set --content-max-width');
      });
    },

    'y.qq.com': {
      n: {
        ryqq_v2: {
          async player_radio() {
            // disable document.title for performance
            Object.defineProperty(document, 'title', {
              value: '',
              writable: true,
            });

            // controls
            const ms = navigator.mediaSession;
            ms.setActionHandler('nexttrack', () => $('.btn_next')?.click());
            ms.metadata ??= new MediaMetadata();

            const md = {
              title: await $.wait('#song_name'),
              artist: await $.wait('#singer_name'),
              album_img: await $.wait('img#song_pic'),
            };
            const update_metadata = () => {
              ms.metadata = new MediaMetadata({
                title: md.title.textContent,
                artist: md.artist.childNodes
                  .values()
                  .map((e) => e.textContent)
                  .toArray()
                  .join(' / '),
                album: '',
                artwork: [{ src: md.album_img.src }],
              });
            };
            update_metadata();
            $.observe(await $.wait('#song_name > a'), update_metadata, {
              attributes: true,
              attributeFilter: ['href'],
            });
          },
        },
      },
    },

    'www.bilibili.com': {
      ''() {
        $.injectCss(
          `.feed-card,.bili-feed-card,.bili-video-card{margin-top:0px !important}
body,.bili-header,.bili-header__bar,.bili-header__banner,.center-search-container{min-width:0px !important}
main,.bili-header__channel{width:100% !important}
.feed-roll-btn{left:0 !important}`,
        );
      },
      video() {
        document.body.addEventListener('keydown', (e) => {
          if (e.key !== 'c') return;
          const close_btn = $('.bpx-player-ctrl-subtitle-close-switch');
          const btn = !close_btn?.classList.contains('bpx-state-active')
            ? close_btn
            : $('.bpx-player-ctrl-subtitle-language-item');
          if (btn) btn.click();
          else log.warn('no subtitles');
        });
        tm.hack.onFetch(void 0, async (res) => {
          if (
            !res.url.startsWith('https://api.bilibili.com/x/v2/reply/wbi/main')
          )
            return;
          const body = await res.json();
          body['data']['replies'].map(
            (e) =>
              (e['member']['uname'] +=
                ` [${e['reply_control']['location']?.slice(5) ?? '未知'}]`),
          );
          log.info('change replies');

          const headers = new Headers(res.headers);
          headers.delete('content-length');
          return new Response(JSON.stringify(body), {
            status: res.status,
            statusText: res.statusText,
            headers,
          });
        });
      },
    },

    'liuxue.koolearn.com': {
      ielts: {
        ''() {
          const size = '18px';
          $.injectCss(
            `p,div{font-size:${size} !important}.highlighted{background-color:darkgreen !important}`,
          );
          document.body.style.fontSize = size;
        },
        listen: {
          answer() {
            $.wait('audio').then((e) => {
              e.volume = 1;
              e.onloadeddata = () => e.play();
            });
          },
          async result() {
            document.addEventListener('keydown', (e) => {
              if (e.key != ' ') return;
              e.preventDefault();
              const el = $('audio');
              if (!el) return;
              el.paused ? el.play() : el.pause();
            });
            (await $.wait('.section-warp')).onclick = async (e) => {
              const el = e.target;
              if (el instanceof HTMLParagraphElement) {
                await navigator.clipboard.writeText(el.textContent);
                log.info('copied');
              }
            };
          },
        },
      },
    },
  });
})();
