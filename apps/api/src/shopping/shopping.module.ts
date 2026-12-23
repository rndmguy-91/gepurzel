import { Module } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { ListsController } from './lists.controller';
import { ListsService } from './lists.service';
import { NeedsService } from './needs.service';
import { ShoppingController } from './shopping.controller';
import { ShoppingService } from './shopping.service';
import { StoresController } from './stores.controller';
import { StoresService } from './stores.service';

// Listen und Märkte zuerst: „shopping/lists“ darf nicht als „shopping/:id“ verstanden werden
@Module({
  controllers: [ListsController, StoresController, ShoppingController],
  providers: [CatalogService, ShoppingService, StoresService, ListsService, NeedsService],
  exports: [ShoppingService, ListsService, CatalogService, NeedsService],
})
export class ShoppingModule {}
