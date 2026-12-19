import { Controller, Get } from '@nestjs/common';
import { config } from './config.js';
import { pool } from './database/client.js';

/** Interrogé par Docker et par le répartiteur : une copie qui ne répond pas ne reçoit plus de trafic. */
@Controller('health')
export class HealthController {
  @Get()
  async check() {
    await pool.query('SELECT 1');
    return { status: 'ok', instance: config.INSTANCE_NAME };
  }
}
