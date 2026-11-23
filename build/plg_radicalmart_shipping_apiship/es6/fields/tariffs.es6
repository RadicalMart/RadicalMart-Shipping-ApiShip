/*
 * @package     RadicalMart Shipping ApiShip Plugin
 * @subpackage  plg_radicalmart_shipping_apiship
 * @version     __DEPLOY_VERSION__
 * @author      RadicalMart Team - radicalmart.ru
 * @copyright   Copyright (c) 2026 RadicalMart. All rights reserved.
 * @license     GNU/GPL license: https://www.gnu.org/copyleft/gpl.html
 * @link        https://radicalmart.ru/
 */

"use strict";

import JoomlaAjax from "../utils/joomla-ajax.es6";
import MessagesService from "../utils/messages.es6";
import {ClassLoaderUtil} from "../utils/class-loader.es6";
import {ElementsUtil} from "../utils/elements.es6";
import {EventsUtil} from "../utils/events.es6";

class RadicalMartShippingApiShipFieldTariffs {
	initialize = false;

	initialization(el_container) {
		if (this.initialize) {
			return;
		}

		this.attribute = 'radicalmart-shipping-apiship-field-tariffs';
		this.el_container = el_container;
		this.id = el_container.id;
		this.el_form = el_container.closest('form');
		this.messages = new MessagesService({
			prefix: 'ApiShip',
			owner: this,
			error: ElementsUtil.getElementByAttribute(this.attribute, 'error', el_container),
			loading: ElementsUtil.getElementByAttribute(this.attribute, 'loading', el_container)
		});

		let options = Joomla.getOptions('plg_radicalmart_shipping_apiship.field.tariffs'),
			fieldOptions = Joomla.getOptions(this.id);
		if (!options?.controller || !this.el_form || !fieldOptions) {
			return;
		}

		try {
			this.ajax = new JoomlaAjax(options.controller);
			this.context = fieldOptions.context;
			this.el_list = ElementsUtil.getElementByAttribute(this.attribute, 'list', el_container);
			this.el_field_id = ElementsUtil.getElementByAttribute(this.attribute, 'input_id', el_container);
			this.el_field_name = ElementsUtil.getElementByAttribute(this.attribute, 'input_name', el_container);
			this.el_field_cost = ElementsUtil.getElementByAttribute(this.attribute, 'input_cost', el_container);
			this.el_field_hash = ElementsUtil.getElementByAttribute(this.attribute, 'input_hash', el_container);

			this.initialize = true;
			EventsUtil.triggerCustomEvent('onRadicalMartShippingApiShipFieldTariffsAfterInitialization',
				{instance: this}, el_container, this.constructor.name);
		} catch (error) {
			this.messages.error(error);
		}
	}

	async loadList() {
		if (!this.initialize) {
			return null;
		}

		this.messages.clean();
		this.messages.loading();

		try {
			let formData = new FormData(this.el_form);
			formData.set('field_id', this.id);
			formData.set('field_context', this.context);

			let response = await this.ajax.sendAjax('loadTariffs', formData);
			this.el_list.innerHTML = response.html;
			this.el_field_hash.value = response.hash;

			ElementsUtil.getElementsByAttribute(this.attribute, 'input_tariff', this.el_list)
				.forEach((el_input) => {
					el_input.addEventListener('change', () => {
						this.setFieldValue();
					});
				});
			if (response.value) {
				this.setFieldValue();
			}

			return response;
		} catch (error) {
			this.el_list.innerHTML = '';
			this.setFieldValue();
			this.messages.error(error);

			return null;
		} finally {
			this.messages.loading(false);
		}
	}

	setFieldValue() {
		let el_selected = null;
		ElementsUtil.getElementsByAttribute(this.attribute, 'input_tariff', this.el_list)
			.forEach((el_input) => {
				if (el_input.checked) {
					el_selected = el_input;
				}
			});

		this.el_field_name.value = (el_selected) ? el_selected.getAttribute('data-tariff_name') : '';
		this.el_field_cost.value = (el_selected) ? el_selected.getAttribute('data-tariff_cost') : '';
		this.el_field_id.value = (el_selected) ? el_selected.value : '';
		this.el_field_id.dispatchEvent(new Event('change'));
	}
}

// Loader
document.addEventListener('DOMContentLoaded', () => {
	ClassLoaderUtil.toElements(
		ElementsUtil.getElementsByAttribute('radicalmart-shipping-apiship-field-tariffs', 'container'),
		RadicalMartShippingApiShipFieldTariffs
	).forEach((item) => {
		item.instance.initialization(item.target);
	});
});
