# Produção

Roda o Gatehouse num servidor com Docker, atrás do Caddy, e troca de versão sem sair do ar.

## Como a troca funciona

Existem dois lugares para cada parte, `blue` e `green`, e só um atende por vez. O `deploy.sh`:

1. descobre qual lugar está atendendo e baixa a versão nova para o outro;
2. faz um backup do banco e guarda os últimos 10;
3. roda as migrations;
4. sobe a versão nova e espera ela ficar saudável, primeiro o backend e depois o console;
5. só então para a antiga, que avisa o Caddy e termina os pedidos em andamento antes de sair.

Se a versão nova não ficar saudável, o script para ela e a antiga continua atendendo.

Ninguém é deslogado: sessões, tokens e chaves de assinatura ficam no banco. O que desloga todo mundo é mudar `GATEHOUSE_ISSUER` ou `GATEHOUSE_KEY_ENCRYPTION_KEY`, ou perder o banco.

Durante a troca, `/health/ready` pode responder 503 por até um segundo: é a versão antiga avisando que vai sair, enquanto ainda atende os outros pedidos. Num monitor externo, só alerte depois de duas falhas seguidas.

## Primeira vez

1. Copie esta pasta para o servidor.
2. Copie `.env.example` para `.env`, preencha e rode `chmod 600 .env`.
3. Ponha no Caddy o conteúdo de `Caddyfile.example`, com o endereço da máquina. O Caddy precisa buscar o certificado no Tailscale: ative HTTPS no painel do Tailscale e ponha `TS_PERMIT_CERT_UID=caddy` em `/etc/default/tailscaled`.
4. Rode `./deploy.sh <tag>`.

A tag é o commit da `main`. O workflow `Release` publica uma imagem para cada commit em `ghcr.io`.

## Deploy automático

Quando os testes passam e as três imagens da `main` ficam prontas, o workflow `Release` aponta a tag `production` para elas. O `gatehouse-deploy.timer` olha essa tag a cada minuto e roda o `deploy.sh` quando ela muda. É o servidor que busca a versão: o GitHub não tem acesso a ele.

Uma versão que falhou não é tentada de novo, e uma volta manual de versão vale até a próxima subida na `main`.

As mudanças nesta pasta não chegam sozinhas ao servidor. Copie os arquivos que mudaram.

## Alertas no celular

Os alertas usam o aplicativo [ntfy](https://ntfy.sh). Crie `alerts.env` com `NTFY_TOPIC=` e um nome longo e aleatório, rode `chmod 600 alerts.env` e assine esse nome no aplicativo. Quem souber o nome lê os alertas, então trate-o como senha.

O `gatehouse-watch.timer` checa a cada minuto se o login e o console respondem e se o disco tem espaço, e avisa depois de três falhas seguidas. A cada 10 minutos ele adia um alerta de "servidor sem sinal". Se o servidor cair ou ficar sem internet, ninguém adia, e o alerta chega em até 25 minutos.

## Painel na tela do servidor

`panel.sh` mostra, em português, o que está acontecendo no servidor: a máquina, cada aplicação e as partes dela, os acessos ao vivo, as rotas mais usadas, o banco de dados, quem está conectado e uma linha do tempo com entradas, mudanças e versões. Só precisa do Python 3 e do `tmux`. Para abrir de qualquer lugar com `painel`:

```
ln -s /opt/gatehouse/panel.sh ~/.local/bin/painel
```

Na tela do próprio servidor, `sudo panel/console/install.sh` instala uma fonte com os gráficos e as cores do painel. As fontes comuns de lá têm símbolos demais, e por isso perdem metade das cores.

As aplicações aparecem sozinhas: cada projeto do Docker Compose é uma. Os acessos vêm do Caddy. Para uma aplicação nova aparecer neles, ponha `import access_log` no endereço dela. O registro não guarda o que vem depois do `?` nem os cabeçalhos, porque ali passam códigos e tokens.

## Instalar os serviços

```
chmod +x *.sh
sudo cp systemd/* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now gatehouse-deploy.timer gatehouse-watch.timer
```

Os serviços rodam como `levi-utima` em `/opt/gatehouse`. Mude os arquivos se o usuário ou a pasta forem outros. Para outro serviço avisar quando falhar, ponha `OnFailure=gatehouse-alert@%n.service` nele.

## Voltar uma versão

Rode `./deploy.sh` com a tag anterior, no servidor. A tag no ar fica em `.tag`. O banco não volta atrás, por isso vale a regra abaixo.

## Regra das migrations

Durante a troca, a versão antiga atende com o banco já migrado. Então uma migration não pode quebrar a versão anterior:

- pode criar tabela, coluna opcional ou coluna com valor padrão;
- não pode apagar, renomear, mudar o tipo nem tornar obrigatória uma coluna que a versão no ar usa. Faça em duas entregas: primeiro o código para de usar, depois a migration remove.

## Backup

Os backups em `backups/` ficam no mesmo disco e só são feitos nos deploys. Copie-os para fora do servidor e agende um backup diário. Guarde a `GATEHOUSE_KEY_ENCRYPTION_KEY` em outro lugar: sem ela, as chaves de assinatura e os segredos de MFA do banco não podem ser lidos.
