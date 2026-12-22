import { Module } from '@nestjs/common';
import { ListsController } from './lists.controller';
import { ListsService } from './lists.service';
import { ShoppingController } from './shopping.controller';
import { ShoppingService } from './shopping.service';
import { StoresController } from './stores.controller';
import { StoresService } from './stores.service';

// Listen und Märkte zuerst: „shopping/lists“ darf nicht als „shopping/:id“ verstanden werden
@Module({
  controllers: [ListsController, StoresController, ShoppingController],
  providers: [ShoppingService, StoresService, ListsService],
  exports: [ShoppingService, ListsService],
})
export class ShoppingModule {}
