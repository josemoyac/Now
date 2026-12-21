import 'dotenv/config';
import {test,expect,type Page} from '@playwright/test';
async function choosePlan(page:Page,activity:string,subtype:string,duration:string){
 await page.getByRole('button',{name:'Ahora no',exact:true}).click();
 await expect(page.getByRole('button',{name:activity,exact:true})).toBeVisible();
 if(activity==='Tomar algo')await page.screenshot({path:'test-results/now-home-desktop.png',fullPage:true});
 await page.getByRole('button',{name:activity,exact:true}).click();
 await page.getByRole('button',{name:subtype,exact:true}).click();
 await page.getByRole('button',{name:duration,exact:true}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('button',{name:/Mi comunidad.*Universidad de Sevilla/}).click();
 const confirmation=page.getByRole('dialog');
 await expect(confirmation).toContainText(subtype);
 await expect(confirmation).toContainText('Universidad de Sevilla');
 await confirmation.getByRole('button',{name:'Usar campus de demostración'}).click();
}
test('mobile: preview, notification access, privacy and review before location',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/');
 await page.getByRole('button',{name:'Paseo',exact:true}).click();
 await expect(page.getByText('Una vuelta por el parque')).toBeVisible();
 await page.getByRole('button',{name:'Probar mi primer NOW'}).click();
 await page.getByRole('button',{name:'Ahora no',exact:true}).click();
 await page.getByRole('button',{name:'Notificaciones'}).click();
 await expect(page.getByRole('heading',{name:'Solo lo que importa.'})).toBeVisible();
 await page.getByRole('button',{name:'Perfil',exact:true}).click();
 await page.getByRole('button',{name:'Ajustes y privacidad'}).click();
 await expect(page.getByText('Retirar permiso de ubicación')).toBeVisible();
 await page.getByRole('button',{name:'NOW',exact:true}).click();
 const requests:string[]=[];
 page.on('request',req=>{if(/\/v1\/(consents|intents)$/.test(req.url()))requests.push(req.url());});
 await page.getByLabel('Solo lugares accesibles').check();
 await page.getByRole('button',{name:'Café',exact:true}).click();
 await page.getByRole('button',{name:'Café tranquilo'}).click();
 await page.getByRole('button',{name:'En 15 min'}).click();
 await page.getByRole('button',{name:'1 h 30 min'}).click();
 await page.getByRole('button',{name:/Mi comunidad.*Residencia del Sur/}).click();
 await expect(page.getByRole('dialog')).toContainText('En 15 min · 90 min');
 await expect(page.getByRole('dialog')).toContainText('Residencia del Sur · Lugar accesible');
 await page.screenshot({path:'test-results/now-review-mobile.png',fullPage:true});
 await page.keyboard.press('Escape');
 await expect(page.getByRole('dialog')).toHaveCount(0);
 expect(requests).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('demo José: intención → propuesta → VOY → confirmado → asistencia → cierre',async({page})=>{
 await page.goto('/');await expect(page.getByRole('heading',{name:/Estoy libre/})).toBeVisible();await page.screenshot({path:'test-results/now-landing-desktop.png',fullPage:true});
 await page.getByRole('button',{name:'Probar mi primer NOW'}).click();await expect(page.getByRole('heading',{name:'¿Qué te apetece, José?'})).toBeVisible();
 
 await choosePlan(page,'Tomar algo','Una cerveza','2 horas');
 await expect(page.getByRole('heading',{name:'Tomar algo. ¿NOW?'})).toBeVisible();await expect(page.getByText('Conocerás al grupo y el punto exacto cuando todos acepten.')).toBeVisible();
 await page.getByRole('button',{name:'VOY',exact:true}).click();await expect(page.getByRole('heading',{name:'Nos vemos fuera.'})).toBeVisible();await expect(page.getByText('PUNTO DE ENCUENTRO PÚBLICO')).toBeVisible();
 await page.screenshot({path:'test-results/now-confirmed-desktop.png',fullPage:true});await page.getByRole('button',{name:'Estoy aquí',exact:true}).click();await expect(page.getByRole('button',{name:'Ya estás aquí'})).toBeDisabled();
 await page.getByRole('button',{name:'Demo: simular final del encuentro'}).click();await expect(page.getByRole('heading',{name:'Un buen NOW.'})).toBeVisible();await page.getByRole('button',{name:'Me sentí a gusto'}).click();await expect(page.getByRole('status')).toContainText('feedback');
 await page.getByRole('button',{name:'Comunidades',exact:true}).click();const campus=page.locator('.community-card').filter({has:page.getByRole('heading',{name:'Universidad de Sevilla'})});await expect(campus).toContainText('64 personas');await expect(campus).toContainText('personas por conocer');await campus.getByRole('button',{name:'Ver encuentros de la comunidad'}).click();await expect(campus).toContainText('asistencias');
 await page.locator('.user-mini').click();await expect(page.getByRole('heading',{name:'Tu histórico de NOWs'})).toBeVisible();await expect(page.getByRole('heading',{name:'Personas con las que coincidiste'})).toBeVisible();await page.getByRole('button',{name:'Chats',exact:true}).click();await expect(page.getByRole('heading',{name:'Tus chats.'})).toBeVisible();
});
test('alta OTP → verificar comunidad → intención → grupo confirmado',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByLabel('Email',{exact:true}).fill(`e2e-${Date.now()}@example.test`);await page.getByLabel('Tu nombre',{exact:true}).fill('Eva');await page.getByLabel('Fecha de nacimiento').fill('2001-04-12');await page.getByLabel('País').selectOption('ES');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Recibir código'}).click();
 const code=await page.getByText('Código local de prueba:').textContent();await page.getByLabel('Código',{exact:true}).fill(code!.match(/\d{6}/)![0]);await page.getByRole('button',{name:'Entrar en NOW'}).click();await expect(page.getByRole('heading',{name:'¿Qué te apetece, Eva?'})).toBeVisible();
 await page.getByRole('button',{name:'Ahora no',exact:true}).click();
 await page.getByRole('button',{name:'Comunidades',exact:true}).click();const campus=page.locator('.community-card').filter({has:page.getByRole('heading',{name:'Universidad de Sevilla'})});await campus.getByLabel('Código de comunidad').fill('CAMPUS-NOW');await campus.getByRole('button',{name:'Unirme'}).click();await expect(campus.getByText('Comunidad verificada')).toBeVisible();
 await page.getByRole('button',{name:'Mi NOW',exact:true}).click();await page.getByRole('button',{name:'Café',exact:true}).click();
 await page.getByRole('button',{name:'Café tranquilo'}).click();
 await page.getByRole('button',{name:'2 horas'}).click();
 await page.getByRole('button',{name:/Mi comunidad.*Universidad de Sevilla/}).click();
 await page.getByRole('button',{name:'Usar campus de demostración'}).click();await page.getByRole('button',{name:'VOY',exact:true}).click();await expect(page.getByRole('heading',{name:'Nos vemos fuera.'})).toBeVisible();
 await page.getByRole('button',{name:'Seguridad',exact:true}).click();await page.getByRole('button',{name:'No me siento a gusto. Salir.'}).click();await expect(page.getByRole('status')).toContainText('sin penalización');
 await page.getByRole('button',{name:'Ajustes y privacidad',exact:true}).click();await page.getByRole('button',{name:'Eliminar mi cuenta',exact:true}).click();await page.getByLabel('Escribe ELIMINAR para confirmar').fill('ELIMINAR');await page.getByRole('button',{name:'Eliminar mi cuenta definitivamente'}).click();await expect(page.getByRole('heading',{name:/Estoy libre/})).toBeVisible();
});
test('vista móvil responde sin desbordar y permite cancelación',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.getByRole('heading',{name:/Estoy libre/})).toBeVisible();await page.screenshot({path:'test-results/now-landing-mobile.png',fullPage:true});await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByRole('button',{name:'Lucía',exact:true}).click();await choosePlan(page,'Estudiar','Ir a la biblioteca','1 hora');await expect(page.getByRole('button',{name:'VOY',exact:true})).toBeVisible();await page.screenshot({path:'test-results/now-proposal-mobile.png',fullPage:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await page.getByRole('button',{name:'Ahora paso'}).click();await expect(page.getByRole('heading',{name:'Elige una actividad'})).toBeVisible();
});
test('admin: métricas y configuración auditada',async({page})=>{
 test.skip(!process.env.DEMO_ADMIN_PASSWORD,'Configura DEMO_ADMIN_PASSWORD para ejecutar la prueba de acceso admin local.');
 await page.goto('http://localhost:3102');await page.getByRole('textbox',{name:'Usuario'}).fill('admin');await page.getByLabel('Contraseña').fill(process.env.DEMO_ADMIN_PASSWORD||'');await page.getByRole('button',{name:'Entrar al panel'}).click();await expect(page.getByRole('heading',{name:'Resumen',exact:true})).toBeVisible();await page.getByRole('button',{name:'Actividades',exact:true}).click();
 await page.getByRole('button',{name:'Nueva actividad'}).click();
 const form=page.getByRole('dialog',{name:'Nueva actividad'});
 await form.getByLabel('Identificador de actividad').fill('coffee');
 await form.getByRole('button',{name:'Guardar cambios'}).click();
 await expect(form.getByRole('alert')).toContainText('ya existe');
 await form.getByRole('button',{name:'Cancelar'}).click();
 await page.getByRole('button',{name:'Funciones',exact:true}).click();const row=page.getByRole('row').filter({hasText:'surprise_mode'});await row.getByRole('button',{name:'Desactivar'}).click();await expect(row.getByRole('button',{name:'Activar'})).toBeVisible();await row.getByRole('button',{name:'Activar'}).click();await page.getByRole('button',{name:'Auditoría',exact:true}).click();await expect(page.getByRole('cell',{name:'flag.updated'}).first()).toBeVisible();
});

