// Menu responsivo: abre/fecha no celular e fecha após selecionar uma seção.
		const navToggle = document.querySelector('.nav-toggle');
		const mainNav = document.querySelector('#main-nav');

		navToggle.addEventListener('click', () => {
			const isOpen = mainNav.classList.toggle('open');
			navToggle.setAttribute('aria-expanded', String(isOpen));
			navToggle.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
		});

		mainNav.querySelectorAll('a').forEach((link) => {
			link.addEventListener('click', () => {
				mainNav.classList.remove('open');
				navToggle.setAttribute('aria-expanded', 'false');
				navToggle.setAttribute('aria-label', 'Abrir menu');
			});
		});

		// Formulário: prepara a mensagem e abre uma conversa com a empresa no WhatsApp.
		const form = document.querySelector('#contact-form');
		form.addEventListener('submit', (event) => {
			event.preventDefault();
			if (!form.reportValidity()) return;

			const data = new FormData(form);
			const message = [
				'Olá! Gostaria de conversar com a Almeida Consultoria.',
				'',
				`Empresa: ${data.get('empresa')}`,
				`CNPJ: ${data.get('cnpj')}`,
				`E-mail: ${data.get('email')}`,
				`Telefone: ${data.get('telefone')}`,
				'',
				'Como podemos ajudar?',
				String(data.get('necessidade'))
			].join('\n');

			const whatsappNumber = '5511976905049';
			const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
			window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
		});

		// Ano automático no rodapé.
		document.querySelector('#current-year').textContent = new Date().getFullYear();

		// Navegação por telas: roda do mouse, teclado, toque, menu e botões internos.
		const deck = document.querySelector('#screen-deck');
		const header = document.querySelector('.site-header');
		const panels = Array.from(deck.querySelectorAll(':scope > .screen-panel'));
		const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const LETTER_SEQUENCE_MS = prefersReducedMotion ? 0 : 1420;

		// Divide apenas os textos visíveis em caracteres animáveis. Uma cópia acessível
		// do texto completo é mantida para leitores de tela e tecnologias assistivas.
		const prepareLetterSequence = (panel) => {
			if (panel.dataset.letterSequenceReady === 'true') return;

			const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
			const textNodes = [];
			let currentNode;
			while ((currentNode = walker.nextNode())) {
				const value = currentNode.nodeValue || '';
				const parent = currentNode.parentElement;
				if (!value.trim() || !parent) continue;
				if (parent.closest('svg, script, style, textarea, input, select, option, [aria-hidden="true"], .letter-motion-wrap, .letter-motion-sr-only')) continue;
				textNodes.push(currentNode);
			}

			const groupDelayStep = 10;
			textNodes.forEach((textNode, groupIndex) => {
				const originalText = textNode.nodeValue;
				const characters = Array.from(originalText).filter((character) => !/\s/u.test(character));
				const maxCharStagger = Math.min(300, Math.max(90, characters.length * 5.5));
				const charStep = characters.length > 1 ? maxCharStagger / (characters.length - 1) : 0;
				const groupDelay = Math.min(groupIndex * groupDelayStep, 100);

				const wrapper = document.createElement('span');
				wrapper.className = 'letter-motion-wrap';

				const visual = document.createElement('span');
				visual.className = 'letter-motion-visual';
				visual.setAttribute('aria-hidden', 'true');

				let charIndex = 0;
				const tokens = originalText.match(/\s+|[^\s]+/gu) || [originalText];
				tokens.forEach((token) => {
					if (/^\s+$/u.test(token)) {
						visual.appendChild(document.createTextNode(token));
						return;
					}

					const word = document.createElement('span');
					word.className = 'letter-motion-word';
					Array.from(token).forEach((character) => {
						const letter = document.createElement('span');
						letter.className = 'letter-motion-char';
						letter.textContent = character;
						letter.style.setProperty('--letter-group-delay', `${groupDelay}ms`);
						letter.style.setProperty('--letter-char-delay', `${Math.round(charIndex * charStep)}ms`);
						word.appendChild(letter);
						charIndex += 1;
					});
					visual.appendChild(word);
				});

				const accessibleText = document.createElement('span');
				accessibleText.className = 'letter-motion-sr-only';
				accessibleText.textContent = originalText;
				wrapper.append(visual, accessibleText);
				textNode.replaceWith(wrapper);
			});

			panel.dataset.letterSequenceReady = 'true';
		};

		panels.forEach(prepareLetterSequence);
		const navLinks = Array.from(mainNav.querySelectorAll('a[href^="#"]'));
		let activeIndex = 0;
		let transitionLockedUntil = 0;
		let transitionCleanupTimer = null;
		const PANEL_TRANSITION_MS = 980;
		const TRANSITION_CLEANUP_MS = Math.max(PANEL_TRANSITION_MS + 100, LETTER_SEQUENCE_MS + 100);
		let wheelAccumulator = 0;
		let wheelDirection = 0;
		let touchStartY = null;
		let touchStartScrollTop = 0;

		if (!deck || panels.length === 0) {
			console.error('A navegação por telas não pôde ser inicializada.');
		} else {
			document.body.classList.add('screen-mode');

			const updateDeckHeight = () => {
				const headerHeight = Math.ceil(header.getBoundingClientRect().height);
				deck.style.height = `calc(100dvh - ${headerHeight}px)`;
			};

			const panelForTarget = (target) => {
				if (!target) return null;
				return target.closest('.screen-panel');
			};

			const updateNavigationState = () => {
				navLinks.forEach((link) => {
					const targetId = link.getAttribute('href').slice(1);
					const target = document.getElementById(targetId);
					const targetPanel = panelForTarget(target);
					if (targetPanel === panels[activeIndex]) {
						link.setAttribute('aria-current', 'location');
					} else {
						link.removeAttribute('aria-current');
					}
				});
			};

			const setActivePanel = (nextIndex, options = {}) => {
				const { updateHash = true, resetScroll = true } = options;
				if (nextIndex < 0 || nextIndex >= panels.length) return;

				if (nextIndex === activeIndex) {
					if (resetScroll) panels[activeIndex].scrollTo({ top: 0, behavior: 'smooth' });
					return;
				}

				const previousIndex = activeIndex;
				const previousPanel = panels[previousIndex];
				const direction = nextIndex > previousIndex ? 1 : -1;

				// Se uma navegação for acionada durante outra, limpa o estado de saída
				// anterior para que a nova transição comece sem painéis presos na frente.
				if (transitionCleanupTimer) {
					window.clearTimeout(transitionCleanupTimer);
					transitionCleanupTimer = null;
				}
				panels.forEach((panel) => panel.classList.remove('is-leaving-up', 'is-leaving-down', 'is-text-exiting', 'is-text-entering'));

				// Zera a posição da próxima tela antes de ativá-la, evitando herdar
				// qualquer rolagem interna de uma visita anterior.
				if (resetScroll) panels[nextIndex].scrollTop = 0;

				activeIndex = nextIndex;
				wheelAccumulator = 0;
				wheelDirection = 0;

				panels.forEach((panel, index) => {
					const active = index === activeIndex;
					panel.classList.toggle('is-active', active);
					panel.classList.toggle('is-before', index < activeIndex);
					panel.classList.toggle('is-after', index > activeIndex);
					panel.setAttribute('aria-hidden', String(!active));
					panel.inert = !active;
				});

				// A tela anterior permanece acima da nova enquanto desliza e desaparece.
				previousPanel.classList.add(direction > 0 ? 'is-leaving-up' : 'is-leaving-down');
				if (!prefersReducedMotion) {
					// Reinicia as animações: primeiro as letras antigas desaparecem;
					// em seguida, as letras da nova tela são reconstruídas gradualmente.
					void deck.offsetHeight;
					previousPanel.classList.add('is-text-exiting');
					panels[activeIndex].classList.add('is-text-entering');
				}
				if (resetScroll) {
					const incomingPanel = panels[activeIndex];
					incomingPanel.scrollTop = 0;
					requestAnimationFrame(() => {
						if (panels[activeIndex] === incomingPanel) incomingPanel.scrollTop = 0;
					});
				}
				updateNavigationState();
				transitionLockedUntil = Date.now() + TRANSITION_CLEANUP_MS + 100;

				transitionCleanupTimer = window.setTimeout(() => {
					previousPanel.classList.remove('is-leaving-up', 'is-leaving-down', 'is-text-exiting');
					panels[activeIndex].classList.remove('is-text-entering');
					transitionCleanupTimer = null;
				}, TRANSITION_CLEANUP_MS);

				if (updateHash) {
					const panel = panels[activeIndex];
					const section = panel.matches('section[id]') ? panel : panel.querySelector('section[id]');
					const hashId = section?.id || panel.id;
					if (hashId) {
						try { history.replaceState(null, '', `#${hashId}`); } catch (error) { /* Navegação também funciona em file://. */ }
					}
				}
			};

			const movePanel = (direction) => setActivePanel(activeIndex + direction);
			const canScrollInsidePanel = (panel, direction) => {
				if (!panel) return false;
				const maxScrollTop = Math.max(0, panel.scrollHeight - panel.clientHeight);
				if (maxScrollTop <= 3) return false;
				if (direction > 0) return panel.scrollTop < maxScrollTop - 3;
				return panel.scrollTop > 3;
			};

			// Links internos trocam de tela em vez de rolar a página.
			document.querySelectorAll('a[href^="#"]').forEach((link) => {
				link.addEventListener('click', (event) => {
					const targetId = link.getAttribute('href').slice(1);
					const target = document.getElementById(targetId);
					const targetPanel = panelForTarget(target);
					if (!targetPanel) return;
					event.preventDefault();
					const index = panels.indexOf(targetPanel);
					if (index >= 0) setActivePanel(index);
					mainNav.classList.remove('open');
					navToggle.setAttribute('aria-expanded', 'false');
					navToggle.setAttribute('aria-label', 'Abrir menu');
				});
			});

			// Roda do mouse/trackpad: percorre o conteúdo da tela atual; no limite, troca de tela.
			deck.addEventListener('wheel', (event) => {
				const activePanel = panels[activeIndex];
				if (!activePanel) return;

				// Normaliza eventos medidos em pixels, linhas ou páginas.
				const deltaY = event.deltaMode === 1
					? event.deltaY * 16
					: event.deltaMode === 2
						? event.deltaY * activePanel.clientHeight
						: event.deltaY;
				if (Math.abs(deltaY) < 1) return;

				// Bloqueia a inércia do mouse/trackpad durante a transição. Sem isso,
				// o mesmo gesto que troca de tela continua rolando a tela recém-aberta.
				if (Date.now() < transitionLockedUntil) {
					wheelAccumulator = 0;
					wheelDirection = 0;
					event.preventDefault();
					return;
				}

				const direction = deltaY > 0 ? 1 : -1;
				if (canScrollInsidePanel(activePanel, direction)) {
					wheelAccumulator = 0;
					wheelDirection = 0;
					return; // A rolagem nativa percorre os cartões e demais conteúdos.
				}

				// No início/fim do conteúdo, um gesto maior aciona a transição vertical.
				event.preventDefault();
				if (wheelDirection !== direction) wheelAccumulator = 0;
				wheelDirection = direction;
				wheelAccumulator += deltaY;
				if (Math.abs(wheelAccumulator) < 65) return;
				wheelAccumulator = 0;
				wheelDirection = 0;
				if (Date.now() < transitionLockedUntil) return;
				movePanel(direction);
			}, { passive: false });

			// Teclado: PageDown/Space/seta para baixo avança; PageUp/seta para cima volta.
			document.addEventListener('keydown', (event) => {
				if (event.altKey || event.ctrlKey || event.metaKey) return;
				if (event.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
				let direction = 0;
				if (['ArrowDown', 'PageDown', ' '].includes(event.key)) direction = 1;
				if (['ArrowUp', 'PageUp'].includes(event.key)) direction = -1;
				if (event.key === 'Home') { event.preventDefault(); setActivePanel(0); return; }
				if (event.key === 'End') { event.preventDefault(); setActivePanel(panels.length - 1); return; }
				if (!direction) return;
				event.preventDefault();
				if (Date.now() < transitionLockedUntil) return;
				const activePanel = panels[activeIndex];
				if (canScrollInsidePanel(activePanel, direction)) {
					activePanel.scrollBy({ top: direction * Math.max(220, activePanel.clientHeight * .65), behavior: 'smooth' });
				} else if (Date.now() >= transitionLockedUntil) {
					movePanel(direction);
				}
			});

			// Celular/tablet: deslizar para cima ou para baixo troca de tela quando não há mais conteúdo interno.
			deck.addEventListener('touchstart', (event) => {
				touchStartY = event.changedTouches[0]?.clientY ?? null;
				touchStartScrollTop = panels[activeIndex].scrollTop;
			}, { passive: true });
			deck.addEventListener('touchend', (event) => {
				if (touchStartY === null) return;
				const endY = event.changedTouches[0]?.clientY ?? touchStartY;
				const delta = touchStartY - endY;
				touchStartY = null;
				if (Math.abs(delta) < 70 || Date.now() < transitionLockedUntil) return;
				const direction = delta > 0 ? 1 : -1;
				const activePanel = panels[activeIndex];
				const panelDidScroll = Math.abs(activePanel.scrollTop - touchStartScrollTop) > 3;
				if (!panelDidScroll && !canScrollInsidePanel(activePanel, direction)) movePanel(direction);
			}, { passive: true });

			// Abre diretamente a tela indicada na URL, quando houver um fragmento válido.
			const initialTarget = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
			const initialPanel = panelForTarget(initialTarget);
			const initialIndex = initialPanel ? panels.indexOf(initialPanel) : 0;
			panels.forEach((panel, index) => {
				panel.classList.toggle('is-active', index === initialIndex);
				panel.classList.toggle('is-before', index < initialIndex);
				panel.classList.toggle('is-after', index > initialIndex);
				panel.setAttribute('aria-hidden', String(index !== initialIndex));
				panel.inert = index !== initialIndex;
			});
			activeIndex = Math.max(0, initialIndex);
			panels[activeIndex].scrollTop = 0;
			window.scrollTo(0, 0);
			requestAnimationFrame(() => {
				if (panels[activeIndex]) panels[activeIndex].scrollTop = 0;
				window.scrollTo(0, 0);
			});
			updateDeckHeight();
			updateNavigationState();
			window.addEventListener('resize', updateDeckHeight);
			window.addEventListener('popstate', () => {
				const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
				const panel = panelForTarget(target);
				if (panel) setActivePanel(panels.indexOf(panel), { updateHash: false });
			});
		}
