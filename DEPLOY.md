# Развёртывание PiConstruct на новом сервере

Инструкция описывает серверный режим ветки `refactoring`. Проверки после запуска выполняются с самого сервера.

## 1. Подготовить сервер

- Linux с Docker Engine и плагином Docker Compose. У пользователя должен быть доступ к Docker. Для установки компонентов и подготовки TLS-сертификата могут понадобиться права администратора.
- Git, OpenSSL и curl. Серверу нужен доступ к репозиторию, реестрам контейнеров и источникам зависимостей для сборки.
- Доменное имя, направленное на сервер, и выданный для него TLS-сертификат. Подготовить файлы полной цепочки сертификата и закрытого ключа. Порты 80 и 443 на хосте должны быть свободны.
- Доступный из контейнера OpenAI-совместимый API и имя модели для AI-помощника. Сборщик образов Raspberry Pi использует Docker через `/var/run/docker.sock`.

## 2. Получить код и заполнить окружение

Из каталога, где будет размещён проект, выполнить:

```bash
git clone --branch refactoring https://github.com/Eaglet12IQ/startup-team-1.git
cd startup-team-1
git rev-parse --short HEAD
umask 077
cp .env.example .env
```

Записать выведенный идентификатор коммита в журнал развёртывания. В `.env` задать `JWT_SECRET`, `AUTH_SERVICE_POSTGRES_PASSWORD` и `CHAT_POSTGRES_PASSWORD`. Для каждого значения отдельно можно выполнить `openssl rand -hex 32`. Указать `CHAT_POSTGRES_USER` и `CHAT_POSTGRES_DB`, заменив значения `change-me`. Для AI-помощника заполнить `LLM_URL` базовым адресом OpenAI-совместимого API, `MODEL_NAME` именем доступной модели и `LLM_API_KEY` ключом провайдера, если он требуется. Адрес API должен разрешаться из контейнера `ai-agent`. Внутренние имена служб и порты из шаблона можно оставить при запуске штатного состава Compose.

В конец `.env` добавить актуальные значения для своего сервера:

```dotenv
DEPLOY_TLS_CERT=/etc/letsencrypt/live/display.example.org/fullchain.pem
DEPLOY_TLS_KEY=/etc/letsencrypt/live/display.example.org/privkey.pem
```

Использовать абсолютные пути к существующим файлам. Файл `.env` с ключами и имена файлов сертификатов относятся к конфигурации конкретного сервера.

## 3. Подключить сертификат и запустить сервисы

В корне проекта создать файл `compose.deploy.yml` со следующим содержимым:

```yaml
services:
  frontend:
    volumes:
      - type: bind
        source: ${DEPLOY_TLS_CERT:?Set DEPLOY_TLS_CERT in .env}
        target: /etc/nginx/ssl/fullchain.pem
        read_only: true
        bind:
          create_host_path: false
      - type: bind
        source: ${DEPLOY_TLS_KEY:?Set DEPLOY_TLS_KEY in .env}
        target: /etc/nginx/ssl/privkey.pem
        read_only: true
        bind:
          create_host_path: false
```

Эти монтирования заменяют базовые по совпадающим путям внутри контейнера. В сессии Bash из корня проекта выполнить:

```bash
compose() {
  docker compose --env-file .env -f docker-compose.yml -f compose.deploy.yml "$@"
}

compose config -q
compose up --build -d
compose ps -a
```

После инициализации `kong-migrations` и `kong-setup` должны завершиться с кодом `0`. Остальные сервисы должны оставаться запущенными. Если инициализация не завершилась или контейнер перезапускается, проверить вывод `compose logs --tail=100` для конкретного сервиса и повторить запуск после устранения причины.

## 4. Проверить готовность

Подставить настроенное доменное имя вместо `display.example.org`. Параметр `--resolve` направляет проверочные запросы к nginx на этом же сервере и сохраняет проверку имени в сертификате.

```bash
deploy_domain=display.example.org
compose exec -T frontend nginx -t
curl -sS --resolve "$deploy_domain:80:127.0.0.1" \
  -o /dev/null -w '%{http_code} %{redirect_url}\n' "http://$deploy_domain/"
curl -fsS --resolve "$deploy_domain:443:127.0.0.1" \
  -o /dev/null -w '%{http_code}\n' "https://$deploy_domain/"
```

Первый запрос должен вернуть `308` и адрес HTTPS, второй – `200`. В браузере открыть приложение, зарегистрировать тестового пользователя, войти и создать проект. Для проверки AI-помощника открыть редактор этого проекта и отправить запрос на генерацию схемы.

Постоянные данные хранятся в томах Compose и в каталогах `constructor-service/schemas` и `constructor-service/uploads`. Их следует сохранять при обновлении или переносе. Штатная остановка проекта выполняется командой `compose down`.
