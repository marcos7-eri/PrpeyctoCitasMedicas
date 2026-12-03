# Proyecto integrador: Citas Médicas

Proyecto de Erik Salvatierra Choque y Russel. Incluye portal **Next.js**, API **NestJS**, aplicación móvil y base de datos **Supabase PostgreSQL**.

## Pruebas y ramas

- Cada push a `dev` ejecuta pruebas unitarias, de integración y E2E, además de compilar y validar Compose y Terraform.
- Cada push a `main` repite esas pruebas, publica las imágenes en Docker Hub y crea o actualiza la VM en OCI con Terraform y Ansible.
- Las pruebas unitarias se ejecutan con `npm run test:unit --prefix backend`; las de integración con `npm run test:integration --prefix backend`. Las E2E de navegador se ejecutan con `npm run test:e2e --prefix frontend` mientras el frontend está activo en el puerto 3000.
- Los tests de CI usan dobles de Supabase y una URL pública de prueba. No escriben datos de pacientes en la base real.

Los mensajes de commit usan Conventional Commits: `feat(scope): ...`, `fix(scope): ...`, `test(scope): ...` o `docs: ...`. Cada integrante firma sus propios commits; `Co-authored-by` se usa solo cuando ambos participaron en ese cambio.

## Secretos y variables de GitHub

En **Settings → Secrets and variables → Actions**, configura:

| Tipo | Nombres |
| --- | --- |
| Secrets Docker Hub | `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` |
| Secrets OCI | `OCI_TENANCY_OCID`, `OCI_USER_OCID`, `OCI_COMPARTMENT_OCID`, `OCI_FINGERPRINT`, `OCI_API_PRIVATE_KEY`, `OCI_NAMESPACE`, `TF_STATE_BUCKET` |
| Secrets SSH | `SSH_PRIVATE_KEY`, `SSH_PUBLIC_KEY` (mismo par de claves) |
| Secrets de aplicación | `SUPABASE_SERVICE_ROLE_KEY`; `GROQ_API_KEY` es opcional |
| Variables | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `OCI_REGION` (opcional; por defecto `sa-saopaulo-1`) |

El bucket privado `TF_STATE_BUCKET` debe existir antes del primer despliegue. El estado se guarda en `citas-medicas/terraform.tfstate`, separado del proyecto de estacionamiento. Nunca subas las claves privadas ni archivos `.env` al repositorio.

Cuando todos los secretos estén configurados, crea la variable de repositorio `ENABLE_DEPLOY=true`. Desde entonces, cada push a `main` despliega la VM. Mientras falten credenciales, `main` publica las imágenes y deja el job `deploy` omitido. Para ejecutar el despliegue sin otro commit, usa **Actions → Publicar MAIN en OCI → Run workflow** tras activar la variable.

## Infraestructura y acceso

Terraform crea una VCN, subred pública, gateway, reglas de red, IP pública y VM Ubuntu 24.04. La forma configurada es `VM.Standard.A2.Flex` con 1 OCPU y 4 GB; **genera cargos en OCI mientras esté activa**. Ansible instala Docker, Git, UFW, iptables, XFCE y VNC, y arranca `backend`, `frontend`, `gateway` y `cloudflare` con Docker Compose.

El resumen del job `deploy` de GitHub Actions muestra la IP y la URL HTTPS `trycloudflare.com`. Esta URL no requiere cuenta de Cloudflare, pero es temporal y puede cambiar cuando se recrea el túnel. Para usar un dominio fijo se necesita una cuenta de Cloudflare y un dominio propio.

Desde PowerShell en Windows, con la clave SSH configurada:

```powershell
ssh -i "$env:USERPROFILE\.ssh\parking_oci" ubuntu@IP_PUBLICA
ssh -i "$env:USERPROFILE\.ssh\parking_oci" -N -L 6080:127.0.0.1:6080 ubuntu@IP_PUBLICA
```

La segunda orden permite abrir `http://localhost:6080/vnc.html` en el navegador. VNC y noVNC solo escuchan localmente en la VM; se accede mediante ese túnel SSH.

Para eliminar los recursos de **este proyecto**, abre **Actions → Destruir infraestructura OCI de citas → Run workflow** y escribe exactamente `DESTRUIR CITAS`. El workflow ejecuta `terraform destroy` sobre el estado `citas-medicas/terraform.tfstate`; elimina la VM y su red. La base de datos Supabase externa permanece.
